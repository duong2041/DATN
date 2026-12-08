'use strict';

const crypto = require('node:crypto');

const version = '20261125-appointment-admin-support';
const codes = ['appointments.view', 'appointments.confirm', 'appointments.check_in'];
const checksum = crypto.createHash('sha256').update(codes.join(',')).digest('hex');

async function migrate(db, { rollback = false, allowMain = false } = {}) {
  const [[{ name }]] = await db.query('SELECT DATABASE() AS name');
  if (!/^dentcare_(?:test_ui|restore_phase0)_[0-9_]+$/.test(name) && !(allowMain && name === 'dentcare_db')) {
    throw new Error('Target database must be an isolated DentCare copy or explicitly approved main');
  }
  await db.beginTransaction();
  try {
    const [[role]] = await db.query("SELECT id FROM roles WHERE name='admin' FOR UPDATE");
    if (!role) throw new Error('Admin role missing');
    const [applied] = await db.execute('SELECT checksum FROM system_migrations WHERE version=?', [version]);
    if (applied.length && applied[0].checksum !== checksum) throw new Error('Migration checksum differs');
    if (rollback && applied.length) {
      const [[receipt]] = await db.execute("SELECT details FROM audit_logs WHERE action=? AND target_type='role' AND target_id=? ORDER BY id DESC LIMIT 1", [version, role.id]);
      const added = typeof receipt?.details === 'string' ? JSON.parse(receipt.details).added : receipt?.details?.added;
      if (!Array.isArray(added) || !added.every(code => codes.includes(code))) throw new Error('Migration receipt missing or invalid');
      for (const code of added) await db.execute("DELETE rp FROM role_permissions rp JOIN permissions p ON p.id=rp.permission_id WHERE rp.role_id=? AND p.code=? AND rp.scope='all'", [role.id, code]);
      await db.execute('DELETE FROM system_migrations WHERE version=?', [version]);
    } else if (!rollback && !applied.length) {
      const added = [];
      for (const code of codes) {
        const [[permission]] = await db.execute('SELECT id FROM permissions WHERE code=?', [code]);
        if (!permission) throw new Error('Missing permission '+code);
        const [[existing]] = await db.execute('SELECT scope FROM role_permissions WHERE role_id=? AND permission_id=?', [role.id, permission.id]);
        if (existing && existing.scope !== 'all') throw new Error('Review an existing scoped grant for '+code);
        if (!existing) {
          await db.execute("INSERT INTO role_permissions(role_id,permission_id,scope) VALUES (?,?,'all')", [role.id, permission.id]);
          added.push(code);
        }
      }
      await db.execute("INSERT INTO audit_logs(action,target_type,target_id,details,request_id,outcome,created_at,updated_at) VALUES (?,'role',?,?,?,'success',NOW(),NOW())", [version, role.id, JSON.stringify({added}), crypto.randomUUID()]);
      await db.execute('INSERT INTO system_migrations(version,checksum) VALUES (?,?)', [version, checksum]);
    }
    await db.commit();
  } catch (error) {
    await db.rollback();
    throw error;
  }
}

module.exports = migrate;
