'use strict';
const {catalogue,defaults}=require('../src/config/permission-catalog.cjs');
async function migrate(db,{allowProduction=false}={}){
 const [[target]]=await db.query('SELECT DATABASE() AS name');
 if(!/^dentcare_test_rbac_[0-9_]+$/.test(target.name)&&!(allowProduction&&target.name==='dentcare_db'))throw Error('RBAC migration is restricted to the approved isolated test database');
 const [columns]=await db.query('SHOW COLUMNS FROM roles');
 if(columns.find(c=>c.Field==='name').Type.startsWith('enum'))await db.query('ALTER TABLE roles MODIFY name VARCHAR(64) NOT NULL');
 for(const [name,type] of Object.entries({is_system:'BOOLEAN NOT NULL DEFAULT 0',is_protected:'BOOLEAN NOT NULL DEFAULT 0',revision:'INT UNSIGNED NOT NULL DEFAULT 1'}))if(!columns.some(c=>c.Field===name))await db.query('ALTER TABLE roles ADD COLUMN '+db.escapeId(name)+' '+type);
 await db.query(`CREATE TABLE IF NOT EXISTS permissions (
 id INT AUTO_INCREMENT PRIMARY KEY,code VARCHAR(100) NOT NULL UNIQUE,resource VARCHAR(50) NOT NULL,action VARCHAR(40) NOT NULL,display_name VARCHAR(100) NOT NULL,group_name VARCHAR(100) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs`);
 await db.query(`CREATE TABLE IF NOT EXISTS role_permissions (
 role_id INT NOT NULL,permission_id INT NOT NULL,scope VARCHAR(16) NOT NULL DEFAULT 'all',
 PRIMARY KEY(role_id,permission_id),CONSTRAINT fk_rbac_role FOREIGN KEY(role_id) REFERENCES roles(id) ON DELETE RESTRICT,
 CONSTRAINT fk_rbac_permission FOREIGN KEY(permission_id) REFERENCES permissions(id) ON DELETE RESTRICT,
 CONSTRAINT ck_rbac_scope CHECK(scope IN ('all','assigned'))
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs`);
 await db.query(`CREATE TABLE IF NOT EXISTS rbac_audit_logs (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,actor_id INT NOT NULL,action VARCHAR(50) NOT NULL,target_type VARCHAR(30) NOT NULL,target_id INT NOT NULL,
 before_data JSON NULL,after_data JSON NULL,created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX rbac_audit_target(target_type,target_id,created_at),CONSTRAINT fk_rbac_actor FOREIGN KEY(actor_id) REFERENCES users(id) ON DELETE RESTRICT
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs`);
 await db.beginTransaction();
 try{
  const [[state]]=await db.query('SELECT COUNT(*) AS count FROM permissions');
  if(state.count===0){
   for(const p of catalogue)await db.query('INSERT INTO permissions(code,resource,action,display_name,group_name) VALUES (?,?,?,?,?)',[p.code,p.resource,p.action,p.display_name,p.group_name]);
   const [roles]=await db.query('SELECT id,name FROM roles');
   const [permissions]=await db.query('SELECT id,code FROM permissions');
   for(const role of roles){
    if(!Object.hasOwn(defaults,role.name))throw Error('Unknown legacy role: review before migration');
    await db.query('UPDATE roles SET is_system=1,is_protected=?,updated_at=updated_at WHERE id=?',[['admin','customer','patient'].includes(role.name),role.id]);
    for(const code of defaults[role.name]){
     const p=permissions.find(p=>p.code===code),definition=catalogue.find(p=>p.code===code);
     await db.query('INSERT INTO role_permissions(role_id,permission_id,scope) VALUES(?,?,?)',[role.id,p.id,role.name==='dentist'&&definition.scoped?'assigned':'all']);
    }
   }
  }
  await db.commit();
 }catch(e){await db.rollback();throw e;}
 return target.name;
}
module.exports={migrate};
if(require.main===module)(async()=>{
 const env=require('../scripts/rbac-test-env.cjs').load();
 const db=await require('mysql2/promise').createConnection({host:env.DB_HOST,port:env.DB_PORT,user:env.DB_USER,password:env.DB_PASSWORD,database:env.DB_NAME});
 try{console.log('RBAC migrated: '+await migrate(db));}finally{await db.end();}
})().catch(e=>{console.error(e.message);process.exitCode=1});
