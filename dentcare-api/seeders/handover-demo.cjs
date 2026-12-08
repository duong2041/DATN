'use strict';
const assert = require('node:assert/strict');
const mysql = require('mysql2/promise');
const { catalogue, defaults } = require('../src/config/permission-catalog.cjs');
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env'), quiet: true });

async function main() {
  const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DENTCARE_DEMO_PASSWORD } = process.env;
  assert.equal(process.argv[2], '--empty-local-demo');
  assert.ok(['localhost', '127.0.0.1'].includes(DB_HOST));
  assert.equal(DB_NAME, 'dentcare_db');
  assert.ok(DENTCARE_DEMO_PASSWORD && DENTCARE_DEMO_PASSWORD.length >= 12 && Buffer.byteLength(DENTCARE_DEMO_PASSWORD) <= 72, 'Set DENTCARE_DEMO_PASSWORD (12 chars minimum, 72 UTF-8 bytes maximum)');
  const connection = await mysql.createConnection({ host: DB_HOST, port: Number(DB_PORT || 3306), database: DB_NAME, user: DB_USER, password: DB_PASSWORD });
  try {
    const [[{ locked }]] = await connection.query("SELECT GET_LOCK('dentcare_submission_seed', 0) AS locked");
    assert.equal(locked, 1, 'A seed operation is already running');
    await connection.beginTransaction();
    const [tables] = await connection.query("SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'");
    assert.equal(tables.length, 35, 'Import the handover schema first');
    for (const { name } of tables) {
      const [rows] = await connection.query('SELECT 1 FROM ' + mysql.escapeId(name) + ' LIMIT 1');
      assert.equal(rows.length, 0, 'Refusing to seed non-empty table: ' + name);
    }
    const permissionIds = new Map();
    for (const p of catalogue) {
      const [{ insertId }] = await connection.execute('INSERT INTO permissions (code,resource,action,display_name,group_name) VALUES (?,?,?,?,?)', [p.code,p.resource,p.action,p.display_name,p.group_name]);
      permissionIds.set(p.code, insertId);
    }
    const names = { admin:'Quản trị hệ thống', owner:'Chủ phòng khám', clinic_manager:'Quản lý phòng khám', hr_manager:'Quản lý nhân sự', dentist:'Bác sĩ', nurse:'Điều dưỡng', receptionist:'Lễ tân', cashier:'Thu ngân', customer:'Khách hàng', patient:'Bệnh nhân' };
    const hash = await require('bcryptjs').hash(DENTCARE_DEMO_PASSWORD, 12);
    const users = new Map();
    for (const [role, codes] of Object.entries(defaults)) {
      const [{ insertId: roleId }] = await connection.execute('INSERT INTO roles (name,display_name,is_system,is_protected,created_at,updated_at) VALUES (?,?,1,?,NOW(),NOW())',[role,names[role],['admin','customer','patient'].includes(role)]);
      for (const code of new Set(codes)) {
        const permission = catalogue.find(entry => entry.code === code);
        await connection.execute('INSERT INTO role_permissions (role_id,permission_id,scope) VALUES (?,?,?)',[roleId,permissionIds.get(code),role === 'dentist' && permission.scoped ? 'assigned' : 'all']);
      }
      if (role === 'patient') continue;
      const email = role + '@dentcare.example';
      const [{insertId:userId}] = await connection.execute('INSERT INTO users (full_name,email,password_hash,phone,is_active,created_at,updated_at) VALUES (?,?,?,?,1,NOW(),NOW())',[names[role]+' mẫu',email,hash,role === 'customer' ? '0900000000' : null]);
      users.set(role,userId);
      await connection.execute('INSERT INTO user_roles (user_id,role_id,created_at,updated_at) VALUES (?,?,NOW(),NOW())',[userId,roleId]);
    }
    const [{insertId:specialty}] = await connection.execute('INSERT INTO specializations (name,description,created_at,updated_at) VALUES (?,?,NOW(),NOW())',['Nha khoa tổng quát','Danh mục minh họa']);
    await connection.execute('INSERT INTO services (name,price,duration_minutes,is_active,specialization_id,created_at,updated_at) VALUES (?,150000,30,1,?,NOW(),NOW())',['Khám và tư vấn nha khoa',specialty]);
    await connection.execute('INSERT INTO staff_profiles (user_id,specialization_id,employee_code,is_available_online,is_profile_published,created_at,updated_at) VALUES (?,?,?,1,1,NOW(),NOW())',[users.get('dentist'),specialty,'DEMO-DOCTOR']);
    await connection.execute('INSERT INTO patients (user_id,patient_code,full_name,phone,email,created_at,updated_at) VALUES (?,?,?,?,?,NOW(),NOW())',[users.get('customer'),'DEMO-PATIENT','Bệnh nhân mẫu','0900000000','customer@dentcare.example']);
    for(let offset=0; offset<7; offset++){
      const day = new Date(Date.now()+7*3600000+offset*86400000).toISOString().slice(0,10);
      await connection.execute("INSERT INTO schedules (dentist_id,work_date,start_time,end_time,slot_duration_minutes,max_patients,is_available,created_at,updated_at) VALUES (?,?,'08:00:00','17:00:00',30,18,1,NOW(),NOW())",[users.get('dentist'),day]);
    }
    await connection.execute('INSERT INTO system_settings (`key`,`value`,revision,created_at,updated_at) VALUES (?,?,1,NOW(),NOW())',['notification_policy',JSON.stringify({follow_up_days_before:1,appointment_hours_before:24})]);
    await connection.commit();
    console.log('Created synthetic role accounts: <role>@dentcare.example');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

main().catch(error => { console.error(error.code || error.message); process.exitCode = 1; });
