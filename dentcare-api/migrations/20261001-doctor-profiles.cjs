'use strict';
const fields = { professional_title:'VARCHAR(150) NULL', education:'TEXT NULL', work_history:'TEXT NULL', clinical_skills:'TEXT NULL', license_number:'VARCHAR(100) NULL', license_details:'TEXT NULL', certifications:'TEXT NULL', is_profile_published:'TINYINT(1) NOT NULL DEFAULT 1' };
async function migrate(db) {
 const [columns]=await db.query("SHOW COLUMNS FROM staff_profiles");
 for(const [name,type] of Object.entries(fields)) if(!columns.some(c=>c.Field===name)) await db.query('ALTER TABLE staff_profiles ADD COLUMN '+db.escapeId(name)+' '+type);
 await db.query(`CREATE TABLE IF NOT EXISTS doctor_profile_images (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 doctor_id INT NOT NULL,
 kind ENUM('qualification','certificate') NOT NULL,
 storage_key VARCHAR(200) NOT NULL UNIQUE,
 caption VARCHAR(255) NULL,
 sort_order INT NOT NULL DEFAULT 0,
 created_at DATETIME NOT NULL,
 updated_at DATETIME NOT NULL,
 CONSTRAINT fk_doctor_profile_images_user FOREIGN KEY (doctor_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 INDEX doctor_profile_images_order (doctor_id,sort_order,id)
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs`);
}
module.exports={migrate,fields};
if(require.main===module)(async()=>{
 const fs=require('fs'),crypto=require('crypto'),path=require('path');
 const cfg=require('dotenv').parse(fs.readFileSync(path.join(__dirname,'../.env')));
 if(cfg.DB_NAME!=='dentcare_db')throw Error('Unexpected database');
 const info=JSON.parse(fs.readFileSync(path.join(__dirname,'../.verification/doctor-profile-backup.json')));
 const manifest=JSON.parse(fs.readFileSync(info.manifest));
 if(crypto.createHash('sha256').update(fs.readFileSync(info.file)).digest('hex')!==manifest.sha256)throw Error('Backup checksum mismatch');
 const db=await require('mysql2/promise').createConnection({host:cfg.DB_HOST,port:cfg.DB_PORT||3306,user:cfg.DB_USER,password:cfg.DB_PASSWORD,database:cfg.DB_NAME});
 try {await migrate(db);for(const table of manifest.snapshot){const [rows]=await db.query('SELECT '+table.columns.map(c=>db.escapeId(c)).join(',')+' FROM '+db.escapeId(table.name)+' ORDER BY id');if(crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex')!==table.hash)throw Error('Existing data differs: '+table.name);}console.log('Migration complete; all existing column values in 16 tables unchanged.');}finally{await db.end();}
})().catch(e=>{console.error(e.message);process.exitCode=1});
