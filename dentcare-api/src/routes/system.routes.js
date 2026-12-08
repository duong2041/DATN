 'use strict';
const router=require('express').Router();const crypto=require('node:crypto');const {Op}=require('sequelize');
const {authenticate}=require('../middlewares/auth.middleware');const atomic=require('../middlewares/atomic.middleware');
const m=require('../models'),s=require('../models/System'),v=require('../services/system.service');const db=m.sequelize;
const wrap=fn=>async(req,res,next)=>{try{await fn(req,res)}catch(e){next(e)}};
const ok=(res,data)=>res.json({success:true,data});
router.use((req,res,next)=>{if(!/^\/(system\/|follow-up-orders(?:\/|$)|treatment-plans(?:\/|$)|me\/(treatment-plans|follow-up-orders|notification-preferences|push-devices))/.test(req.path))return next('router');req.requestId=crypto.randomUUID();next();});
router.use((req,res,next)=>{res.on('finish',()=>{if(res.statusCode===403)v.audit(req,'access.denied','api',null,{method:req.method,path:req.path},null,'denied').catch(()=>{});});next();});
router.use(authenticate);
router.use((req,res,next)=>{try{if(req.path.startsWith('/system/')){const code=req.path.includes('/audit')?'audit_logs.view':req.path.includes('/deliveries')?(req.method==='GET'?'notification_deliveries.view':'notification_deliveries.retry'):req.method==='GET'?'system.view':'system.configure';v.need(req,code);}next();}catch(e){next(e)}});

router.get('/system/dashboard',wrap(async(req,res)=>{await db.authenticate();ok(res,{database:db.getDatabaseName(),api:'OK',transport:'in_app_only',accounts:await m.User.count(),pending_jobs:await s.Job.count({where:{status:'pending'}}),failed_deliveries:await s.Delivery.count({where:{status:'failed'}}),worker:(await s.Setting.findOne({where:{key:'worker_heartbeat'}}))?.value||null});}));
router.get('/system/health',wrap(async(req,res)=>{await db.authenticate();ok(res,{api:'OK',mysql:'OK',database:db.getDatabaseName(),transport:'in_app_only',worker:(await s.Setting.findOne({where:{key:'worker_heartbeat'}}))?.value||null});}));
router.get('/system/settings',wrap(async(req,res)=>ok(res,await s.Setting.findAll({where:{key:'notification_policy'}}))));
router.patch('/system/settings',atomic(async(req,res)=>{
 const b=req.body;if(Object.keys(b).some(k=>!['revision','follow_up_days_before','appointment_hours_before'].includes(k)))v.fail('Cấu hình không được hỗ trợ');
 if(!Number.isInteger(b.follow_up_days_before)||b.follow_up_days_before<0||b.follow_up_days_before>30||!Number.isInteger(b.appointment_hours_before)||b.appointment_hours_before<1||b.appointment_hours_before>168)v.fail('Khoảng nhắc không hợp lệ');
 const row=await s.Setting.findOne({where:{key:'notification_policy'},transaction:req.transaction,lock:req.transaction.LOCK.UPDATE});if(row.revision!==b.revision)v.fail('Cấu hình đã thay đổi',409);
 await row.update({value:{follow_up_days_before:b.follow_up_days_before,appointment_hours_before:b.appointment_hours_before,transport:'in_app_only'},revision:row.revision+1},{transaction:req.transaction});
 await v.audit(req,'settings.update','settings',row.id,{revision:row.revision},req.transaction);
 const orders=await s.FollowUp.findAll({where:{status:'open'},transaction:req.transaction});for(const o of orders){await v.invalidateOrder(o,req.transaction);await o.update({revision:o.revision+1},{transaction:req.transaction});await v.scheduleOrder(o,req.transaction);}
 const appointments=await m.Appointment.findAll({where:{status:{[Op.in]:['pending','confirmed']}},transaction:req.transaction});for(const a of appointments)await v.appointmentEvent(req,a,req.transaction,null);
 ok(res,row);
}));
router.get('/system/audit-logs',wrap(async(req,res)=>ok(res,{system:await s.Audit.findAll({limit:100,order:[['id','DESC']]}),rbac:await require('../services/rbac.service').select('SELECT * FROM rbac_audit_logs ORDER BY id DESC LIMIT 100')})));
router.get('/system/deliveries',wrap(async(req,res)=>ok(res,await s.Delivery.findAll({limit:100,order:[['id','DESC']]}))));
router.post('/system/deliveries/:id/retry',atomic(async(req,res)=>{const d=await s.Delivery.findByPk(v.id(req.params.id),{transaction:req.transaction,lock:req.transaction.LOCK.UPDATE});if(!d||d.status!=='failed'||d.channel!=='push')v.fail('Chỉ thử lại push đã thất bại',409);await d.update({status:'retry',attempts:0,next_attempt:new Date()},{transaction:req.transaction});await v.audit(req,'delivery.retry','delivery',d.id,{},req.transaction);ok(res,d);}));
router.get(['/follow-up-orders','/me/follow-up-orders'],wrap(async(req,res)=>{
 const where={};if(req.rbac.staff){v.need(req,'follow_ups.view');if(req.userRoles.includes('dentist')){
  if(require('../services/treatment-plan.service').enabled()){
   const sources=await m.MedicalRecord.findAll({where:{dentist_id:req.user.id},attributes:['id'],raw:true});
   where[Op.or]=[{dentist_id:req.user.id},{medical_record_id:sources.map(row=>row.id)}];
  }else where.dentist_id=req.user.id;
 }}else{const p=await m.Patient.findOne({where:{user_id:req.user.id}});where.patient_id=p?.id||-1;}
 if(['today','upcoming'].includes(req.query.status)){
  const today=require('../utils/helpers').clinicDate();
  const filter=req.query.status==='today'?today:{[Op.gt]:today};
  const appointments=await m.Appointment.findAll({where:{appointment_date:filter,status:{[Op.in]:['pending','confirmed','checked_in','in_progress']}},attributes:['id'],raw:true});
  const links=await s.Link.findAll({where:{active:true,appointment_id:appointments.map(row=>row.id)},attributes:['order_id'],raw:true});
  where.id=links.map(row=>row.order_id);where.status='booked';
 }else if(req.query.status==='overdue'){where.status='open';where.due_until={[Op.lt]:require('../utils/helpers').clinicDate()};}
 else if(req.query.status){if(!['open','booked','completed','cancelled'].includes(req.query.status))v.fail('Trạng thái không hợp lệ');where.status=req.query.status;}
 if(req.query.from||req.query.until)where.due_from={...(req.query.from?{[Op.gte]:v.date(req.query.from)}:{}),...(req.query.until?{[Op.lte]:v.date(req.query.until)}:{})};
 const page=Number(req.query.page||1),limit=Number(req.query.limit||20);
 if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>100)v.fail('Phân trang không hợp lệ');
 const direction=req.rbac.staff?'ASC':'DESC';
 const {rows,count}=await s.FollowUp.findAndCountAll({where,limit,offset:(page-1)*limit,order:[['due_from',direction],['id',direction]]});const result=[];
 for(const row of rows){const patient=await v.scope(req,row);const o=row.toJSON();o.patient_name=patient.full_name;
 if(req.rbac.staff){o.patient_phone=patient.phone;o.contacts=await s.Contact.findAll({where:{order_id:row.id},order:[['id','DESC']]});}
 if(req.userRoles.includes('dentist'))o.clinical_notes=(await s.ClinicalNote.findOne({where:{order_id:row.id}}))?.notes||'';
 o.links=await s.Link.findAll({where:{order_id:row.id},order:[['id','DESC']]});
 if(require('../services/treatment-plan.service').enabled()){
  const active=o.links.find(link=>link.active);
  o.appointment=active?await m.Appointment.findByPk(active.appointment_id,{attributes:['id','appointment_code','appointment_date','start_time','status']}):null;
  o.overdue=o.status==='open'&&o.due_until<require('../utils/helpers').clinicDate();
 }
 result.push(o);}
 res.json({success:true,data:result,meta:{page,limit,total:count,totalPages:Math.ceil(count/limit),care_enabled:require('../services/treatment-plan.service').enabled()}});
}));
router.get('/follow-up-orders/:id',wrap(async(req,res)=>{const o=await s.FollowUp.findByPk(v.id(req.params.id));await v.scope(req,o);const data=o.toJSON();if(req.userRoles.includes('dentist'))data.clinical_notes=(await s.ClinicalNote.findOne({where:{order_id:o.id}}))?.notes||'';ok(res,data);}));
router.post('/follow-up-orders',atomic(async(req,res)=>{
 v.need(req,'follow_ups.create');if(!req.userRoles.includes('dentist'))v.fail('Chỉ bác sĩ được chỉ định',403);
 const rec=await m.MedicalRecord.findByPk(v.id(req.body.medical_record_id),{transaction:req.transaction,lock:req.transaction.LOCK.UPDATE});if(!rec||rec.dentist_id!==req.user.id)v.fail('Bệnh án ngoài phạm vi phụ trách',403);
 if(rec.status!=='completed')v.fail('Cần hoàn thiện bệnh án trước khi chỉ định');
 const from=v.date(req.body.due_from),until=v.date(req.body.due_until||from);if(until<from)v.fail('Khoảng ngày không hợp lệ');
 const instructions=v.text(req.body.patient_instructions||'');
 const clinical=v.text(req.body.clinical_notes||'',10000);
 if(from<rec.visit_date)v.fail('Ngày tái khám không được trước ngày khám');
 if(rec.appointment_id){const apt=await m.Appointment.findByPk(rec.appointment_id,{transaction:req.transaction});if(apt?.status!=='completed')v.fail('Cần xác nhận hoàn thành khám trước khi chỉ định');}
 const existing=await s.FollowUp.findAll({where:{medical_record_id:rec.id,due_from:from,due_until:until,status:{[Op.in]:['open','booked']}},transaction:req.transaction});
 for(const previous of existing){const note=await s.ClinicalNote.findOne({where:{order_id:previous.id},transaction:req.transaction});if(previous.patient_instructions===instructions&&(note?.notes||'')===clinical){ok(res,previous);return;}}
 const staged=require('../services/treatment-plan.service').enabled();
 const doctorId=staged&&req.body.dentist_id?v.id(req.body.dentist_id):req.user.id;
 if(doctorId!==req.user.id){const doctor=await m.User.findByPk(doctorId,{transaction:req.transaction,include:[{association:'roles',attributes:['name']}]});if(!doctor?.is_active||!doctor.roles.some(role=>role.name==='dentist'))v.fail('Bác sĩ phụ trách không hợp lệ');}
 if(staged&&existing.length)v.fail('Bệnh án đã có chỉ định trong khoảng này. Vui lòng cập nhật chỉ định hiện tại.',409);
 const o=await s.FollowUp.create({patient_id:rec.patient_id,dentist_id:doctorId,medical_record_id:rec.id,source_appointment_id:rec.appointment_id,due_from:from,due_until:until,patient_instructions:instructions},{transaction:req.transaction});
 await s.ClinicalNote.create({order_id:o.id,notes:clinical},{transaction:req.transaction});await v.scheduleOrder(o,req.transaction);await v.notifyFollowUp(o,req.transaction);await v.audit(req,'follow_up.create','follow_up',o.id,{source_record_id:rec.id},req.transaction);ok(res,o);
}));
router.patch('/follow-up-orders/:id',atomic(async(req,res)=>{
 v.need(req,'follow_ups.update');const o=await s.FollowUp.findByPk(v.id(req.params.id),{transaction:req.transaction,lock:req.transaction.LOCK.UPDATE});await v.scope(req,o,{clinical:true});
 if(o.status!=='open')v.fail('Chỉ sửa chỉ định chưa đặt lịch',409);if(o.revision!==req.body.revision)v.fail('Chỉ định đã thay đổi',409);
 const from=v.date(req.body.due_from),until=v.date(req.body.due_until||from);if(until<from)v.fail('Khoảng ngày không hợp lệ');
 await v.invalidateOrder(o,req.transaction);await o.update({due_from:from,due_until:until,patient_instructions:v.text(req.body.patient_instructions||''),revision:o.revision+1},{transaction:req.transaction});
 if(req.body.clinical_notes!==undefined)await s.ClinicalNote.update({notes:v.text(req.body.clinical_notes,10000)},{where:{order_id:o.id},transaction:req.transaction});
 await v.scheduleOrder(o,req.transaction);await v.notifyFollowUp(o,req.transaction);await v.audit(req,'follow_up.update','follow_up',o.id,{revision:o.revision},req.transaction);ok(res,o);
}));
router.post('/follow-up-orders/:id/cancel',atomic(async(req,res)=>{v.need(req,'follow_ups.cancel');const o=await s.FollowUp.findByPk(v.id(req.params.id),{transaction:req.transaction,lock:req.transaction.LOCK.UPDATE});await v.scope(req,o,{clinical:true});if(o.status!=='open')v.fail('Chỉ hủy chỉ định chưa đặt lịch',409);await o.update({status:'cancelled',revision:o.revision+1},{transaction:req.transaction});await v.invalidateOrder(o,req.transaction);await v.audit(req,'follow_up.cancel','follow_up',o.id,{},req.transaction);ok(res,o);}));
router.post('/follow-up-orders/:id/complete',atomic(async(req,res)=>{v.need(req,'follow_ups.update');const o=await s.FollowUp.findByPk(v.id(req.params.id),{transaction:req.transaction,lock:req.transaction.LOCK.UPDATE});await v.scope(req,o,{clinical:true});
 const rec=await m.MedicalRecord.findByPk(v.id(req.body.medical_record_id),{transaction:req.transaction});const link=rec&&await s.Link.findOne({where:{order_id:o.id,appointment_id:rec.appointment_id,active:true},transaction:req.transaction});const apt=link&&await m.Appointment.findByPk(link.appointment_id,{transaction:req.transaction});
 if(o.status!=='booked'||!rec||rec.id===o.medical_record_id||rec.patient_id!==o.patient_id||rec.dentist_id!==req.user.id||rec.status!=='completed'||apt?.status!=='completed'||rec.visit_date<o.due_from||rec.visit_date>new Date().toISOString().slice(0,10)||new Date(apt.appointment_date+'T'+apt.start_time+'+07:00')>new Date())v.fail('Chưa có căn cứ hoàn thành tái khám',409);
 await o.update({status:'completed',completed_record_id:rec.id,revision:o.revision+1},{transaction:req.transaction});await v.audit(req,'follow_up.complete','follow_up',o.id,{record_id:rec.id},req.transaction);ok(res,o);
}));
router.post('/follow-up-orders/:id/contact-logs',atomic(async(req,res)=>{v.need(req,'follow_ups.contact');const o=await s.FollowUp.findByPk(v.id(req.params.id),{transaction:req.transaction});await v.scope(req,o);if(!['contacted','no_answer','requested_callback','declined'].includes(req.body.outcome))v.fail('Kết quả không hợp lệ');const row=await s.Contact.create({order_id:o.id,actor_id:req.user.id,outcome:req.body.outcome,note:v.text(req.body.note||'',500)},{transaction:req.transaction});await v.audit(req,'follow_up.contact','follow_up',o.id,{outcome:row.outcome},req.transaction);ok(res,row);}));
router.post('/follow-up-orders/:id/contact-notification',atomic(async(req,res)=>{v.need(req,'follow_ups.contact');const o=await s.FollowUp.findByPk(v.id(req.params.id),{transaction:req.transaction});const p=await v.scope(req,o);await v.queue({user_id:p.user_id,event:'contact_reception',reference_type:'follow_up_order',reference_id:o.id,version:o.revision,suffix:'contact'},req.transaction);await v.audit(req,'follow_up.contact_notification','follow_up',o.id,{},req.transaction);ok(res,{queued:true});}));
router.get('/me/notification-preferences',wrap(async(req,res)=>{const p=await s.Preference.findOne({where:{user_id:req.user.id}});ok(res,p||{in_app:true,push:false,appointment_reminders:true,follow_up_reminders:true});}));
router.patch('/me/notification-preferences',atomic(async(req,res)=>{const allowed=['in_app','push','appointment_reminders','follow_up_reminders'];if(Object.keys(req.body).some(k=>!allowed.includes(k)||typeof req.body[k]!=='boolean'))v.fail('Tùy chọn không hợp lệ');const [p]=await s.Preference.findOrCreate({where:{user_id:req.user.id},transaction:req.transaction});await p.update(req.body,{transaction:req.transaction});ok(res,p);}));
router.get('/me/push-devices',wrap(async(req,res)=>ok(res,await s.Device.findAll({where:{user_id:req.user.id},attributes:['id','installation_id','platform','active','updated_at']}))));
router.post('/me/push-devices',atomic(async(req,res)=>{if(process.env.EXTERNAL_NOTIFICATIONS_ENABLED!=='true')v.fail('Push notification đang tắt; chưa đăng ký thiết bị trong giai đoạn triển khai này',503);const {installation_id,token,platform}=req.body;if(!['android','ios'].includes(platform)||!/^mock:[a-zA-Z0-9_-]{8,100}$/.test(token||'')||!/^[a-zA-Z0-9_-]{8,100}$/.test(installation_id||''))v.fail('Môi trường thử chỉ chấp nhận token mock hợp lệ');
 const existing=await s.Device.findOne({where:{[Op.or]:[{installation_id},{token}]},transaction:req.transaction,lock:req.transaction.LOCK.UPDATE});if(existing&&existing.user_id!==req.user.id)v.fail('Thiết bị đã thuộc tài khoản khác',409);
 let d;if(existing)d=await existing.update({installation_id,token,platform,active:true},{transaction:req.transaction});else d=await s.Device.create({user_id:req.user.id,installation_id,token,platform},{transaction:req.transaction});ok(res,{id:d.id,platform:d.platform,active:d.active});}));
router.delete('/me/push-devices/:id',atomic(async(req,res)=>{const d=await s.Device.findOne({where:{id:v.id(req.params.id),user_id:req.user.id},transaction:req.transaction});if(!d)v.fail('Không tìm thấy thiết bị',404);await d.update({active:false},{transaction:req.transaction});ok(res,{revoked:true});}));
const plans=require('../services/treatment-plan.service');
function requireCare(req,res,next){if(!plans.enabled())return res.status(404).json({success:false,message:'Liệu trình chưa được bật'});next();}
router.get(['/treatment-plans','/me/treatment-plans'],requireCare,wrap(async(req,res)=>{const result=await plans.list(req);res.json({success:true,data:result.rows,meta:result.meta});}));
router.get(['/treatment-plans/:id','/me/treatment-plans/:id'],requireCare,wrap(async(req,res)=>ok(res,await plans.detail(req,v.id(req.params.id)))));
router.post('/treatment-plans',requireCare,atomic(async(req,res)=>ok(res,await plans.create(req,req.transaction))));
router.patch('/treatment-plans/:id',requireCare,atomic(async(req,res)=>ok(res,await plans.update(req,v.id(req.params.id),req.transaction))));
router.post('/treatment-plans/:id/sessions',requireCare,atomic(async(req,res)=>ok(res,await plans.addSession(req,v.id(req.params.id),req.transaction))));
module.exports=router;
