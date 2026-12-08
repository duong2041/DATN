(function productionMigration(){
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
if(!process.argv.includes('--apply-approved-main'))throw Error('Explicit --apply-approved-main is required');
const root=path.resolve(__dirname,'../..'),cfg=require('../src/config/database').development,receipt=JSON.parse(fs.readFileSync(root+'/.runtime/rbac/production-backup-verified.json')),hash=v=>crypto.createHash('sha256').update(v).digest('hex');
assert.equal(cfg.database,'dentcare_db');assert.equal(receipt.status,'RESTORE_VERIFIED');assert.equal(receipt.main_database,cfg.database);assert.equal(process.env.DB_SYNC,'false');
assert.equal(hash(fs.readFileSync(receipt.backup+'/dentcare_db.sql')),receipt.dump_sha256);
(async()=>{const db=await require('mysql2/promise').createConnection({host:cfg.host,port:cfg.port,user:cfg.username,password:cfg.password,database:cfg.database});
try{
 const [[target]]=await db.query('SELECT DATABASE() AS name');assert.equal(target.name,'dentcare_db');
 const [tables]=await db.query('SHOW TABLES');assert.equal(tables.length,receipt.tables.length,'Unexpected table additions');
 for(const t of receipt.tables){const [rows]=await db.query('SELECT * FROM '+db.escapeId(t.table)+' ORDER BY id'),[ddl]=await db.query('SHOW CREATE TABLE '+db.escapeId(t.table));assert.equal(hash(JSON.stringify(rows)),t.data_sha256,'Data drift: '+t.table);assert.equal(hash(ddl[0]['Create Table']),t.schema_sha256,'Schema drift: '+t.table)}
 const [roles]=await db.query('SELECT * FROM roles ORDER BY id'),{catalogue,defaults}=require('../src/config/permission-catalog.cjs');
 for(const r of roles)assert.ok(Object.hasOwn(defaults,r.name),'Unknown legacy role');
 const [[admins]]=await db.query("SELECT COUNT(DISTINCT u.id) AS n FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE r.name='admin' AND u.is_active=1");assert.ok(admins.n>0,'No active administrator');
 await require('../migrations/20261013-rbac.cjs').migrate(db,{allowProduction:true});
 const checks=[];
 for(const t of receipt.tables){const [rows]=await db.query('SELECT * FROM '+db.escapeId(t.table)+' ORDER BY id');
  if(t.table==='roles'){for(const role of roles){const current=rows.find(r=>r.id===role.id);for(const k of Object.keys(role))assert.equal(String(current[k]),String(role[k]),'Original role field changed '+k)}}
  else assert.equal(hash(JSON.stringify(rows)),t.data_sha256,'Original data changed: '+t.table);
  checks.push({table:t.table,original_data_unchanged:true,count:rows.length});
 }
 const [ps]=await db.query('SELECT code FROM permissions ORDER BY code');assert.deepEqual(ps.map(p=>p.code),catalogue.map(p=>p.code).sort());
 for(const role of roles){const [rows]=await db.query('SELECT p.code,rp.scope FROM role_permissions rp JOIN permissions p ON p.id=rp.permission_id WHERE rp.role_id=? ORDER BY p.code',[role.id]);assert.deepEqual(rows.map(r=>r.code),[...defaults[role.name]].sort(),'Grant mismatch '+role.name);}
 const report={status:'MIGRATED_AND_VERIFIED',at:new Date().toISOString(),database:target.name,backup:receipt.backup,restore_database:receipt.restore_database,active_admin_accounts:Number(admins.n),permission_count:catalogue.length,original_tables:checks,users_and_user_roles_untouched:true};
 fs.writeFileSync(root+'/.runtime/rbac/production-migration-result.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await db.end()}})().catch(e=>{console.error(e.message);process.exitCode=1});
})();