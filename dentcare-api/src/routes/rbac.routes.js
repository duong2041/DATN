'use strict';
const router=require('express').Router();
const {authenticate}=require('../middlewares/auth.middleware');
const atomic=require('../middlewares/atomic.middleware');
const {sequelize,Role,User,UserRole,StaffProfile,Appointment,MedicalRecord,Schedule}=require('../models');
const access=require('../services/rbac.service');
const {catalogue}=require('../config/permission-catalog.cjs');
const {successResponse}=require('../utils/helpers');
const wrap=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){next(e)}};
router.use((req,res,next)=>{
 if(!/^\/(roles(?:\/|$)|permissions$|users\/\d+\/(roles|effective-permissions)$)/.test(req.path))return next('router');
 next();
});
router.use((req,res,next)=>access.enabled()?next():res.status(503).json({success:false,message:'RBAC chưa được kích hoạt trên môi trường này'}));
router.use(authenticate,(req,res,next)=>req.rbac?.admin?next():res.status(403).json({success:false,message:'Chỉ Admin được quản lý phân quyền'}));
const idOf=value=>{const id=Number(value);if(!Number.isInteger(id)||id<1)access.fail('ID không hợp lệ',400);return id};
const text=(value,max,required=false)=>{if(typeof value!=='string'||value.length>max||(required&&!value.trim()))access.fail('Thông tin vai trò không hợp lệ',400);return value.trim()};
function fields(body,allowed){if(Object.keys(body).some(k=>!allowed.includes(k)))access.fail('Có trường không được phép thay đổi',400)}
async function lockRole(req){
 const id=idOf(req.params.id),t=req.transaction;
 const [role]=await access.select('SELECT * FROM roles WHERE id=:id FOR UPDATE',{id},t);
 if(!role)access.fail('Không tìm thấy vai trò',404);
 if(role.is_protected)access.fail('Vai trò hệ thống này được bảo vệ');
 if(req.rbac.roles.some(r=>r.id===id))access.fail('Không được chỉnh sửa vai trò đang gán cho chính mình');
 if(req.body.revision!==role.revision)access.fail('Vai trò đã được thay đổi. Hãy tải lại trước khi lưu.',409);
 return role;
}
router.get('/permissions',wrap(async(req,res)=>{
 const rows=await access.select('SELECT * FROM permissions ORDER BY id');
 successResponse(res,rows.map(p=>({...p,...catalogue.find(c=>c.code===p.code)})));
}));
router.get('/roles',wrap(async(req,res)=>{
 const rows=await access.select('SELECT r.*,COUNT(DISTINCT ur.user_id) AS user_count FROM roles r LEFT JOIN user_roles ur ON ur.role_id=r.id GROUP BY r.id ORDER BY r.is_system DESC,r.id');
 // Keep the legacy role visible only while accounts still need migration.
 successResponse(res,rows.filter(r=>r.name!=='patient'||Number(r.user_count)>0));
}));
router.post('/roles',atomic(async(req,res)=>{
 fields(req.body,['name','display_name','description']);
 const name=text(req.body.name,64,true);
 if(!/^[a-z][a-z0-9_]{2,63}$/.test(name))access.fail('Mã vai trò gồm chữ thường, số, gạch dưới; từ 3 ký tự',400);
 const reserved=['admin','owner','hr_manager','dentist','doctor','nurse','receptionist','cashier','customer','patient','super_admin','superadmin'];
 if(reserved.includes(name))access.fail('Mã vai trò hệ thống được bảo vệ',400);
 if(await Role.count({where:{name},transaction:req.transaction}))access.fail('Mã vai trò đã tồn tại',409);
 const role=await Role.create({name,display_name:text(req.body.display_name,100,true),description:text(req.body.description??'',2000),is_system:false,is_protected:false,revision:1},{transaction:req.transaction});
 await access.audit(req,'role.create','role',role.id,null,role.toJSON(),req.transaction);
 successResponse(res,role,'Đã tạo vai trò. Vai trò mới chưa có quyền.',201);
}));
router.put('/roles/:id',atomic(async(req,res)=>{
 fields(req.body,['display_name','description','revision']);
 const role=await lockRole(req),after={display_name:text(req.body.display_name,100,true),description:text(req.body.description??'',2000)};
 await sequelize.query('UPDATE roles SET display_name=:display_name,description=:description,revision=revision+1,updated_at=NOW() WHERE id=:id',{replacements:{...after,id:role.id},transaction:req.transaction});
 await access.audit(req,'role.update','role',role.id,role,after,req.transaction);
 successResponse(res,{...role,...after,revision:role.revision+1},'Đã cập nhật vai trò');
}));
router.get('/roles/:id/permissions',wrap(async(req,res)=>{
 const role=await Role.findByPk(idOf(req.params.id));if(!role)access.fail('Không tìm thấy vai trò',404);
 const permissions=await access.select('SELECT p.code,rp.scope FROM role_permissions rp JOIN permissions p ON p.id=rp.permission_id WHERE rp.role_id=:id ORDER BY p.code',{id:role.id});
 successResponse(res,{role,permissions});
}));
router.put('/roles/:id/permissions',atomic(async(req,res)=>{
 fields(req.body,['permissions','revision']);
 const role=await lockRole(req),items=req.body.permissions;
 if(!Array.isArray(items)||items.length>catalogue.length)access.fail('Danh sách quyền không hợp lệ',400);
 const codes=new Set();
 for(const p of items){
  const definition=catalogue.find(c=>c.code===p?.code);
  if(!definition||codes.has(p.code)||!['all','assigned'].includes(p.scope))access.fail('Quyền hoặc phạm vi không hợp lệ',400);
  if(definition.protected)access.fail('Không được cấp quyền quản trị hệ thống cho vai trò nhân viên');
  if(!definition.scoped&&p.scope!=='all')access.fail('Quyền này không hỗ trợ phạm vi phụ trách',400);
  if(role.name==='dentist'&&definition.scoped&&p.scope!=='assigned')access.fail('Bác sĩ chỉ được truy cập dữ liệu phụ trách');
  codes.add(p.code);
 }
 for(const p of items){const [resource,action]=p.code.split('.');if(action!=='view'&&catalogue.some(c=>c.code===resource+'.view')&&!codes.has(resource+'.view'))access.fail('Cần quyền Xem trước khi cấp thao tác cho '+resource,400);}
 const before=await access.select('SELECT p.code,rp.scope FROM role_permissions rp JOIN permissions p ON p.id=rp.permission_id WHERE rp.role_id=:id',{id:role.id},req.transaction);
 await sequelize.query('DELETE FROM role_permissions WHERE role_id=:id',{replacements:{id:role.id},transaction:req.transaction});
 for(const p of items)await sequelize.query('INSERT INTO role_permissions(role_id,permission_id,scope) SELECT :id,id,:scope FROM permissions WHERE code=:code',{replacements:{id:role.id,code:p.code,scope:p.scope},transaction:req.transaction});
 await sequelize.query('UPDATE roles SET revision=revision+1,updated_at=NOW() WHERE id=:id',{replacements:{id:role.id},transaction:req.transaction});
 await access.audit(req,'permissions.replace','role',role.id,before,items,req.transaction);
 successResponse(res,{revision:role.revision+1},'Đã lưu quyền. Quyền mới có hiệu lực ở yêu cầu tiếp theo.');
}));
router.get('/users/:id/effective-permissions',wrap(async(req,res)=>{
 const id=idOf(req.params.id);if(!await User.findByPk(id))access.fail('Không tìm thấy tài khoản',404);
 successResponse(res,await access.load(id));
}));
router.put('/users/:id/roles',atomic(async(req,res)=>{
 fields(req.body,['role_ids','version','confirm_admin']);
 const id=idOf(req.params.id),ids=req.body.role_ids;
 if(!Array.isArray(ids)||!ids.length||ids.length>12||ids.some(v=>!Number.isInteger(v)||v<1)||new Set(ids).size!==ids.length)access.fail('Danh sách vai trò không hợp lệ',400);
 await access.accountGuard(req,id,ids,undefined,req.transaction);
 const before=await access.load(id,req.transaction);
 if(req.body.version!==before.version)access.fail('Phân quyền tài khoản đã thay đổi. Hãy tải lại.',409);
 if(before.roles.some(r=>['customer','patient'].includes(r.name)))access.fail('Tài khoản khách hàng không được chuyển thành nhân viên bằng chức năng này');
 const roles=await Role.findAll({where:{id:ids},transaction:req.transaction});
 if(roles.length!==ids.length||roles.some(r=>['customer','patient'].includes(r.name)))access.fail('Vai trò không hợp lệ cho nhân viên',400);
 const becomingAdmin=roles.some(r=>r.name==='admin');
 if((before.admin||becomingAdmin)&&req.body.confirm_admin!==true)access.fail('Cần xác nhận thay đổi vai trò quản trị',400);
 if(before.roles.some(r=>r.name==='dentist')&&!roles.some(r=>r.name==='dentist')){
  const used=(await Appointment.count({where:{dentist_id:id},transaction:req.transaction}))+(await MedicalRecord.count({where:{dentist_id:id},transaction:req.transaction}))+(await Schedule.count({where:{dentist_id:id},transaction:req.transaction}));
  if(used)access.fail('Bác sĩ đã có lịch hoặc bệnh án. Giữ vai trò nghề nghiệp và thu hồi các quyền cần thiết.',409);
 }
 if(roles.some(r=>r.name==='dentist')&&!await StaffProfile.findOne({where:{user_id:id},transaction:req.transaction}))access.fail('Cần hồ sơ nhân viên trước khi gán vai trò bác sĩ',400);
 await UserRole.destroy({where:{user_id:id},transaction:req.transaction});
 await UserRole.bulkCreate(ids.map(role_id=>({user_id:id,role_id})),{transaction:req.transaction});
 await access.audit(req,'user.roles.replace','user',id,before.roles,roles.map(r=>({id:r.id,name:r.name})),req.transaction);
 successResponse(res,await access.load(id,req.transaction),'Đã cập nhật vai trò nhân viên');
}));
router.get('/roles/:id/audit',wrap(async(req,res)=>{
 const id=idOf(req.params.id);
 successResponse(res,await access.select("SELECT id,actor_id,action,target_type,target_id,before_data,after_data,created_at FROM rbac_audit_logs WHERE target_type='role' AND target_id=:id ORDER BY id DESC LIMIT 50",{id}));
}));
module.exports=router;
