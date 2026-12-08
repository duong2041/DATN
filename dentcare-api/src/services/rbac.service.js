'use strict';
const crypto=require('node:crypto');
const {QueryTypes}=require('sequelize');
const sequelize=require('../config/sequelize');
const enabled=()=>process.env.RBAC_ENABLED==='true';
const fail=(message,status=403)=>{throw Object.assign(new Error(message),{status})};
const select=(sql,replacements={},transaction)=>sequelize.query(sql,{replacements,transaction,type:QueryTypes.SELECT});
async function load(userId,transaction){
 const roles=await select('SELECT r.id,r.name,r.display_name,r.is_system,r.is_protected,r.revision FROM roles r JOIN user_roles ur ON ur.role_id=r.id WHERE ur.user_id=:id ORDER BY r.id',{id:userId},transaction);
 const rows=await select('SELECT p.code,rp.scope,r.id AS role_id FROM user_roles ur JOIN roles r ON r.id=ur.role_id JOIN role_permissions rp ON rp.role_id=r.id JOIN permissions p ON p.id=rp.permission_id WHERE ur.user_id=:id ORDER BY p.code,r.id',{id:userId},transaction);
 const admin=roles.some(r=>r.name==='admin'),staff=roles.some(r=>!['customer','patient'].includes(r.name));
 const scopes={};
 for(const p of rows)if(scopes[p.code]!=='all')scopes[p.code]=p.scope;
 // System Admin has explicit technical permissions only.
 return {roles,staff,admin,permissions:Object.keys(scopes),scopes,version:crypto.createHash('sha256').update(JSON.stringify({roles,rows})).digest('hex')};
}
const has=(req,code)=>!!req.rbac&&req.rbac.permissions.includes(code);
const assigned=(req,resource)=>!!req.rbac&&!req.rbac.admin&&(req.userRoles.includes('dentist')||(req.rbac.scopes[resource+'.view']==='assigned'||(req.method!=='GET'&&Object.entries(req.rbac.scopes).some(([code,scope])=>code.startsWith(resource+'.')&&scope==='assigned'))));
const staff=(req)=>req.rbac?req.rbac.staff:req.userRoles.some(r=>!['customer','patient'].includes(r));
async function present(user){
 if(!enabled())return user.toJSON?user.toJSON():user;
 const access=await load(user.id);
 return {...(user.toJSON?user.toJSON():user),rbac_enabled:true,system_test:false,permissions:access.permissions,permission_scopes:access.scopes,authorization_version:access.version};
}
function required(req){
 const p=new URL(req.originalUrl,'http://localhost').pathname.replace(/^\/api/,'');
 const method=req.method;
 if(p.startsWith('/system/'))return [p.includes('/audit')?'audit_logs.view':p.includes('/deliveries')?(method==='GET'?'notification_deliveries.view':'notification_deliveries.retry'):method==='GET'?'system.view':'system.configure'];
 if(p.startsWith('/follow-up-orders')||p.startsWith('/treatment-plans')||p.startsWith('/me/'))return [];
 if(/^\/auth\//.test(p)||/^\/notifications(?:\/|$)/.test(p)||p==='/users/avatar')return [];
 if(/^\/roles(?:\/|$)/.test(p)||p==='/permissions'||/^\/users\/\d+\/(roles|effective-permissions)$/.test(p))return ['roles.manage'];
 if(/^\/doctor-media\//.test(p))return ['doctor_profiles.view'];
 if(/^\/users\/\d+\/doctor-profile$/.test(p))return [method==='GET'?'doctor_profiles.view':'doctor_profiles.update'];
 if(method==='GET'&&p==='/users/'+req.user.id)return [];
 if(/^\/users(?:\/\d+)?$/.test(p))return ['users.'+({GET:'view',POST:'create',PUT:'update',DELETE:'deactivate'}[method]||'invalid')];
 if(p==='/reports/dashboard')return ['dashboard.view'];
 if(p.startsWith('/reports/'))return ['reports.view'];
 if(p==='/portal/doctor/dashboard')return {any:['appointments.view','schedules.view']};
 if(p==='/portal/cashier/dashboard')return ['invoices.view'];
 if(p==='/portal/cashier/billable-records')return ['invoices.create'];
 if(/^\/portal\/cashier\/invoices\/from-record\//.test(p))return ['invoices.create'];
 if(/^\/portal\/cashier\/transactions$/.test(p))return ['invoices.view'];
 if(/^\/portal\/cashier\/invoices\/\d+\/discount$/.test(p))return ['invoices.create'];
 if(/^\/portal\/cashier\/invoices\/\d+\/qr(?:\/[^/]+)?$/.test(p))return method==='POST'?['invoices.pay']:['invoices.pay','invoices.confirm_simulation'];
 if(/^\/portal\/cashier\/invoices\/\d+\/bank-qr(?:\/check)?$/.test(p))return ['invoices.pay'];
 if(p.endsWith('/settle'))return ['invoices.pay'];
 if(p.endsWith('/confirm-simulation'))return ['invoices.confirm_simulation'];
 if(/^\/appointments(?:\/|$)/.test(p)){
  if(p.endsWith('/available-slots'))return [];
  if(method==='GET')return ['appointments.view'];
  if(method==='POST')return ['appointments.create'];
  const code={confirmed:'confirm',checked_in:'check_in',cancelled:'cancel'}[req.body.status]||'update';
  return ['appointments.'+code];
 }
 if(/^\/invoices(?:\/|$)/.test(p))return ['invoices.'+(method==='GET'?'view':method==='POST'?'create':'pay')];
 if(/^\/medical-records(?:\/|$)/.test(p)){
  const codes=['medical_records.'+(method==='GET'?'view':method==='POST'?'create':'update')];
  if(method!=='GET'&&req.body.complete_visit===true)codes.push('appointments.update');
  if(method!=='GET')for(const key of ['treatments','prescriptions'])if(req.body[key]!==undefined)codes.push(key+'.update');
  return codes;
 }
 for(const resource of ['patients','services','specializations','schedules','medicines']){
  if(p==='/'+resource||new RegExp('^/'+resource+'/(\\d+|bulk)$').test(p))return [resource+'.'+({GET:'view',POST:'create',PUT:'update',DELETE:'delete'}[method]||'invalid')];
 }
 return null;
}
function guard(req){
 if(!req.rbac.staff)return;
 const codes=required(req);
 if(codes===null)fail('API chưa được cấp quyền truy cập');
 const allowed=Array.isArray(codes)?codes.every(c=>has(req,c)):codes.any.some(c=>has(req,c));
 if(!allowed)fail('Bạn không có quyền thực hiện thao tác này');
 if((Array.isArray(codes)&&codes.includes('roles.manage'))&&!req.rbac.admin)fail('Chỉ Admin được quản lý phân quyền');
 if(req.method!=='GET'&&req.originalUrl.includes('/medical-records')&&!req.rbac.admin&&!req.userRoles.includes('dentist'))fail('Chỉ bác sĩ phụ trách được ghi bệnh án');
 req.permissionChecked=true;
}
function sanitize(req,value){
 if(!req.rbac?.staff||req.rbac.admin||value==null||typeof value!=='object')return value;
 if(Array.isArray(value))return value.map(v=>sanitize(req,v));
 const data=value.toJSON?value.toJSON():value,out={};
 const deniedKeys=new Set();
 if(!has(req,'medical_records.view'))for(const k of ['medicalRecords','medical_records','diagnosis','chief_complaint','examination_notes','treatment_plan','dental_chart','blood_pressure','allergies','medical_notes','blood_type'])deniedKeys.add(k);
 if(!has(req,'treatments.view')&&!has(req,'invoices.create'))deniedKeys.add('treatments');
 if(!has(req,'prescriptions.view'))deniedKeys.add('prescriptions');
 if(!has(req,'appointments.view'))deniedKeys.add('appointments');
 if(!has(req,'schedules.view'))deniedKeys.add('schedules');
 for(const [k,v] of Object.entries(data))if(!deniedKeys.has(k)){
  let child=v;
  const resource={medicalRecords:'medical_records',appointments:'appointments',schedules:'schedules'}[k];
  if(resource&&Array.isArray(v)&&assigned(req,resource))child=v.filter(row=>Number(row.dentist_id)===req.user.id);
  if(['treatments','prescriptions'].includes(k)&&Array.isArray(v)&&assigned(req,k)&&data.dentist_id!==undefined&&Number(data.dentist_id)!==req.user.id)child=[];
  out[k]=child instanceof Date?child:sanitize(req,child);
 }
 return out;
}
async function audit(req,action,target_type,target_id,before,after,transaction){
 await sequelize.query('INSERT INTO rbac_audit_logs(actor_id,action,target_type,target_id,before_data,after_data) VALUES(:actor,:action,:type,:id,:before,:after)',{replacements:{actor:req.user.id,action,type:target_type,id:target_id,before:JSON.stringify(before??null),after:JSON.stringify(after??null)},transaction});
}
async function accountGuard(req,userId,newRoleIds,isActive,transaction){
 if(!enabled())return;
 await select("SELECT id FROM roles WHERE name='admin' FOR UPDATE",{},transaction);
 const [target]=await select('SELECT id,is_active FROM users WHERE id=:id FOR UPDATE',{id:userId},transaction);
 if(!target)fail('Không tìm thấy tài khoản',404);
 const existing=await load(userId,transaction);
 if(!req.rbac.admin&&existing.admin)fail('Không được chỉnh sửa tài khoản Admin');
 if(Number(userId)===req.user.id&&(newRoleIds||isActive===false))fail('Không được tự thay đổi vai trò hoặc khóa tài khoản');
 const keepsAdmin=newRoleIds?newRoleIds.some(id=>existing.roles.some(r=>r.id===id&&r.name==='admin')):true;
 if(existing.admin&&target.is_active&&(!keepsAdmin||isActive===false)){
  const [row]=await select("SELECT COUNT(DISTINCT u.id) AS count FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE r.name='admin' AND u.is_active=1",{},transaction);
  if(Number(row.count)<=1)fail('Phải giữ ít nhất một Admin đang hoạt động',409);
 }
}
module.exports={enabled,load,present,has,assigned,staff,required,guard,sanitize,select,fail,audit,accountGuard};
