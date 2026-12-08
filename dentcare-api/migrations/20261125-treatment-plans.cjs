'use strict';
async function migrate(db,{allowMain=false,rollback=false}={}){
 const [[{name}]]=await db.query('SELECT DATABASE() AS name');
 if(!/^dentcare_(?:test_ui|restore_phase0)_[0-9_]+$/.test(name)&&!(allowMain&&name==='dentcare_db'))throw Error('Unapproved migration target');
 if(rollback){
  const [tables]=await db.query("SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('treatment_plan_sessions','treatment_plans')");
  const existing=new Set(tables.map(row=>row.name));
  for(const table of ['treatment_plan_sessions','treatment_plans']){
   if(!existing.has(table))continue;
   const [[{total}]]=await db.query('SELECT COUNT(*) AS total FROM '+db.escapeId(table));
   if(total)throw Error('Treatment plan history exists; keep the tables');
  }
  await db.query('DROP TABLE IF EXISTS treatment_plan_sessions');
  await db.query('DROP TABLE IF EXISTS treatment_plans');
  return;
 }
 await db.query(`CREATE TABLE IF NOT EXISTS treatment_plans (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, code CHAR(36) NOT NULL UNIQUE,
  patient_id INT NOT NULL, dentist_id INT NOT NULL, diagnosis TEXT NOT NULL,
  goal TEXT NOT NULL, method TEXT NOT NULL, start_date DATE NOT NULL, expected_end_date DATE NULL,
  planned_sessions SMALLINT UNSIGNED NOT NULL, status ENUM('planned','in_progress','completed','cancelled') NOT NULL DEFAULT 'planned',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY treatment_plans_dentist_status(dentist_id,status), KEY treatment_plans_patient(patient_id),
  CONSTRAINT treatment_plans_patient_fk FOREIGN KEY(patient_id) REFERENCES patients(id),
  CONSTRAINT treatment_plans_dentist_fk FOREIGN KEY(dentist_id) REFERENCES users(id)
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs`);
 await db.query(`CREATE TABLE IF NOT EXISTS treatment_plan_sessions (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, plan_id INT NOT NULL, medical_record_id INT NOT NULL UNIQUE,
  content TEXT NOT NULL, service_cost DECIMAL(12,2) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY treatment_plan_sessions_plan(plan_id),
  CONSTRAINT treatment_plan_sessions_plan_fk FOREIGN KEY(plan_id) REFERENCES treatment_plans(id),
  CONSTRAINT treatment_plan_sessions_record_fk FOREIGN KEY(medical_record_id) REFERENCES medical_records(id)
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs`);
}
module.exports=migrate;
