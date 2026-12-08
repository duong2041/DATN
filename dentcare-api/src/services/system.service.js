 'use strict';
const crypto=require('node:crypto');const {Op}=require('sequelize');
const m=require('../models'),s=require('../models/System');const db=m.sequelize;
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status})};
const id=value=>{const n=Number(value);if(!Number.isSafeInteger(n)||n<1)fail('ID không hợp lệ');return n};
const date=value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)fail('Ngày không hợp lệ');return value};
const text=(value,max=1000)=>{if(typeof value!=='string'||value.length>max)fail('Nội dung không hợp lệ');return value.trim()};
const has=(req,code)=>req.rbac?.permissions.includes(code);
const need=(req,code)=>{if(!has(req,code))fail('Không có quyền thực hiện',403)};
async function audit(req,action,target,targetId,details,transaction,outcome='success'){
 await s.Audit.create({actor_id:req.user?.id||null,action,target_type:target,target_id:targetId,details,request_id:req.requestId||crypto.randomUUID(),outcome},{transaction});
}
async function scope(req,order,{clinical=false}={}){
 if(!order)fail('Không tìm thấy chỉ định',404);
 const patient=await m.Patient.findByPk(order.patient_id);
 if(!req.rbac?.staff){if(patient?.user_id!==req.user.id)fail('Không tìm thấy chỉ định',404);}
 else {need(req,'follow_ups.view');if(req.userRoles.includes('dentist')&&order.dentist_id!==req.user.id){
  const source=require('./treatment-plan.service').enabled()&&await m.MedicalRecord.findByPk(order.medical_record_id,{attributes:['dentist_id']});
  if(source?.dentist_id!==req.user.id||clinical)fail('Ngoài phạm vi phụ trách',403);
 }}
 if(clinical&&(!req.userRoles.includes('dentist')||order.dentist_id!==req.user.id))fail('Chỉ bác sĩ phụ trách được thao tác chuyên môn',403);
 return patient;
}
async function queue({user_id,event,reference_type,reference_id,version=1,scheduled_at=new Date(),suffix='event'},transaction){
 if(!user_id)return;
 return s.Job.findOrCreate({where:{dedupe_key:[event,reference_type,reference_id,version,user_id,suffix].join(':')},defaults:{user_id,event,reference_type,reference_id,version,scheduled_at},transaction});
}
async function scheduleOrder(order,transaction,{email=true}={}){
 const p=await m.Patient.findByPk(order.patient_id,{transaction});if(!p?.user_id)return;
 const policy=await s.Setting.findOne({where:{key:'notification_policy'},transaction});
 const days=policy?.value.follow_up_days_before??3;
 const at=new Date(order.due_from+'T09:00:00+07:00');at.setTime(at.getTime()-days*86400000);
 await queue({user_id:p.user_id,event:'follow_up_reminder',reference_type:'follow_up_order',reference_id:order.id,version:order.revision,scheduled_at:at},transaction);
 if(require('./treatment-plan.service').enabled())await queue({user_id:p.user_id,event:'follow_up_overdue',reference_type:'follow_up_order',reference_id:order.id,version:order.revision,scheduled_at:new Date(new Date(order.due_until+'T09:00:00+07:00').valueOf()+86400000)},transaction);
 if(email)await require('./follow-up-email.service.cjs').enqueue(order,'follow_up_email_reminder',transaction);
}
async function followUpMessage(order,transaction){
 const doctor=await m.User.findByPk(order.dentist_id,{attributes:['full_name'],transaction});
 const fmt=d=>String(d).split('-').reverse().join('/');
 return 'Tái khám dự kiến: '+fmt(order.due_from)+(order.due_until!==order.due_from?' đến '+fmt(order.due_until):'')+'. '+(doctor?'Bác sĩ: '+doctor.full_name+'. ':'')+'Chưa có giờ hẹn; vui lòng đặt lịch để chọn giờ. '+(order.patient_instructions||'Mở mục Tái khám để xem chỉ định và đặt lịch.');
}
async function notifyFollowUp(order,transaction,{email=true}={}){
 if(email)await require('./follow-up-email.service.cjs').enqueue(order,'follow_up_email_confirmed',transaction);
 const p=await m.Patient.findByPk(order.patient_id,{transaction});if(!p?.user_id)return;
 const pref=await s.Preference.findOne({where:{user_id:p.user_id},transaction});
 if(pref?.in_app===false)return;
 const message=await followUpMessage(order,transaction);
 await m.Notification.findOrCreate({where:{dedupe_key:'follow_up_confirmed:'+order.id+':'+order.revision+':'+p.user_id},defaults:{user_id:p.user_id,type:'system',title:order.revision===1?'Bác sĩ đã xác nhận chỉ định tái khám':'Chỉ định tái khám đã cập nhật',message,reference_type:'follow_up_order',reference_id:order.id},transaction});
}
async function proposeFollowUp(req,record,transaction){
 if(!has(req,'follow_ups.create'))return;
 const dateValue=date(record.follow_up_date);
 const existing=await s.FollowUp.findOne({where:{medical_record_id:record.id,status:{[Op.in]:['open','booked','completed']}},transaction});
 if(existing)return existing;
 const doctorId=req.body.follow_up_dentist_id?id(req.body.follow_up_dentist_id):record.dentist_id;
 if(doctorId!==record.dentist_id){const doctor=await m.User.findByPk(doctorId,{transaction,include:[{association:'roles',attributes:['name']}]});if(!doctor?.is_active||!doctor.roles.some(role=>role.name==='dentist'))fail('Bác sĩ tái khám không hợp lệ');}
 const order=await s.FollowUp.create({patient_id:record.patient_id,dentist_id:doctorId,medical_record_id:record.id,source_appointment_id:record.appointment_id,due_from:dateValue,due_until:dateValue,patient_instructions:text(req.body.follow_up_instructions||'')},{transaction});
 await s.ClinicalNote.create({order_id:order.id,notes:text(req.body.follow_up_clinical_notes||'',10000)},{transaction});
 await scheduleOrder(order,transaction,{email:false});await notifyFollowUp(order,transaction,{email:false});
 await audit(req,'follow_up.propose','follow_up',order.id,{source_record_id:record.id},transaction);
 return order;
}
async function finishLinkedFollowUp(req,record,transaction){
 const link=await s.Link.findOne({where:{appointment_id:record.appointment_id,active:true},transaction,lock:transaction.LOCK.UPDATE});
 if(!link)return;
 const order=await s.FollowUp.findByPk(link.order_id,{transaction,lock:transaction.LOCK.UPDATE});
 if(order?.status!=='booked'||order.patient_id!==record.patient_id||order.dentist_id!==record.dentist_id)return;
 await order.update({status:'completed',completed_record_id:record.id,revision:order.revision+1},{transaction});
 await invalidateOrder(order,transaction);
 await audit(req,'follow_up.complete','follow_up',order.id,{medical_record_id:record.id},transaction);
}
async function invalidateOrder(order,transaction){await s.Job.update({status:'cancelled'},{where:{reference_type:'follow_up_order',reference_id:order.id,status:'pending'},transaction});}
async function linkBooking(req,appointment,transaction){
 if(!req.body.follow_up_order_id)return;
 const order=await s.FollowUp.findByPk(id(req.body.follow_up_order_id),{transaction,lock:transaction.LOCK.UPDATE});
 await scope(req,order);
 if(req.rbac.staff)need(req,'follow_ups.book');
 if(order.patient_id!==appointment.patient_id||order.status!=='open')fail('Chỉ định không thể liên kết lịch này',409);
 // Only the prescribing doctor is allowed for this test workflow.
 if(order.dentist_id!==appointment.dentist_id)fail('Vui lòng chọn bác sĩ chỉ định');
 await s.Link.create({order_id:order.id,appointment_id:appointment.id},{transaction});
 await order.update({status:'booked',revision:order.revision+1},{transaction});await invalidateOrder(order,transaction);
 await require('./follow-up-email.service.cjs').enqueue(order,'follow_up_email_reminder',transaction);
 await audit(req,'follow_up.book','follow_up',order.id,{appointment_id:appointment.id},transaction);
}
async function appointmentEvent(req,appointment,transaction,event){
 await require('./follow-up-email.service.cjs').rescheduleBooked(appointment,transaction);
 const p=await m.Patient.findByPk(appointment.patient_id,{transaction});
 // Repeated identical state updates do not create another event.
 const care=require('./treatment-plan.service').enabled(), version=new Date(appointment.updatedAt||appointment.updated_at).getTime();
 if(care&&event==='appointment_confirmed'&&await s.Link.count({where:{appointment_id:appointment.id,active:true},transaction}))event='follow_up_appointment_confirmed';
 if(event){
  const queued=await queue({user_id:p?.user_id,event,reference_type:'appointment',reference_id:appointment.id,version},transaction);
  if(care&&queued){
   const pref=await s.Preference.findOne({where:{user_id:p.user_id},transaction});
   const [title,message]=messages[event]||messages.appointment_changed;
   if(pref?.in_app!==false)await m.Notification.findOrCreate({where:{dedupe_key:queued[0].dedupe_key},defaults:{user_id:p.user_id,type:['appointment_confirmed','follow_up_appointment_confirmed'].includes(event)?'appointment_confirmed':event==='appointment_cancelled'?'appointment_cancelled':'system',title,message,reference_type:'appointment',reference_id:appointment.id},transaction});
  }
 }
 await s.Job.update({status:'cancelled'},{where:{reference_type:'appointment',reference_id:appointment.id,event:'appointment_reminder',status:'pending'},transaction});
 if(care?appointment.status==='confirmed':['pending','confirmed'].includes(appointment.status)){
 const policy=care?null:await s.Setting.findOne({where:{key:'notification_policy'},transaction});
 const start=new Date(appointment.appointment_date+'T'+appointment.start_time+'+07:00');
 for(const hours of care?[24,2]:[policy?.value.appointment_hours_before??24]){
 const at=new Date(start.valueOf()-hours*3600000);
 if(at>new Date())await queue({user_id:p?.user_id,event:'appointment_reminder',reference_type:'appointment',reference_id:appointment.id,version,scheduled_at:at,suffix:care?hours+'h-'+start.valueOf():'policy-'+(policy?.revision||1)},transaction);
 }
 }
 if(['cancelled','no_show'].includes(appointment.status)){
 const links=await s.Link.findAll({where:{appointment_id:appointment.id,active:true},transaction,lock:transaction.LOCK.UPDATE});
 for(const link of links){const order=await s.FollowUp.findByPk(link.order_id,{transaction,lock:transaction.LOCK.UPDATE});await link.update({active:false},{transaction});if(order.status==='booked'){await order.update({status:'open',revision:order.revision+1},{transaction});await scheduleOrder(order,transaction);await audit(req,'follow_up.reopen','follow_up',order.id,{appointment_id:appointment.id},transaction);}}
 }
}
const messages={follow_up_appointment_confirmed:['Lịch tái khám đã xác nhận','Vui lòng mở lịch hẹn để xem ngày và giờ tái khám.'],appointment_completed:['Đã hoàn tất khám','Bạn có thể xem hồ sơ khám trong DentCare.'],follow_up_overdue:['Đã quá hạn tái khám','Vui lòng mở mục Tái khám để chọn ngày giờ hoặc liên hệ phòng khám.'],follow_up_reminder:['Đến thời gian tái khám','Bạn có chỉ định tái khám cần theo dõi. Vui lòng mở DentCare để xem và đặt lịch.'],appointment_created:['Đã nhận yêu cầu đặt lịch','Yêu cầu của bạn đang chờ phòng khám xác nhận.'],appointment_confirmed:['Lịch hẹn đã xác nhận','Vui lòng mở DentCare để xem thông tin lịch hẹn.'],appointment_cancelled:['Lịch hẹn đã hủy','Vui lòng mở DentCare để xem cập nhật hoặc đặt lịch khác.'],appointment_changed:['Lịch hẹn được cập nhật','Vui lòng mở DentCare để xem trạng thái mới.'],appointment_reminder:['Bạn có lịch khám sắp tới','Vui lòng mở DentCare để kiểm tra lịch khám.'],contact_reception:['Vui lòng liên hệ lễ tân','Phòng khám cần trao đổi với bạn. Vui lòng liên hệ lễ tân DentCare.']};
async function validJob(job,transaction,now=new Date()){
 if(job.reference_type==='follow_up_order'){const o=await s.FollowUp.findByPk(job.reference_id,{transaction});return job.event==='contact_reception'?o&&!['cancelled','completed'].includes(o.status):o?.status==='open'&&o.revision===job.version;}
 if(job.event==='appointment_reminder'){const a=await m.Appointment.findByPk(job.reference_id,{transaction});return a&&['pending','confirmed'].includes(a.status)&&new Date(a.appointment_date+'T'+a.start_time+'+07:00')>now;}
 return true;
}
async function eligibleReminder(job,transaction,now){
 if(job.event==='appointment_reminder'){
  const appointment=await m.Appointment.findByPk(job.reference_id,{transaction});
  if(appointment?.status!=='confirmed')return null;
  const start=new Date(appointment.appointment_date+'T'+appointment.start_time+'+07:00');
  const marker=/(?:^|:)(24|2)h-(\d+)$/.exec(job.dedupe_key);
  if(!marker||Number(marker[2])!==start.valueOf()||start<=now||Math.abs(start.valueOf()-Number(marker[1])*3600000-job.scheduled_at.valueOf())>=1000)return null;
  const patient=await m.Patient.findByPk(appointment.patient_id,{attributes:['user_id'],transaction});
  if(patient?.user_id!==job.user_id)return null;
  const followUp=await s.Link.findOne({where:{appointment_id:appointment.id,active:true},transaction});
  if(followUp){
   const order=await s.FollowUp.findByPk(followUp.order_id,{transaction});
   if(order?.status!=='booked'||order.patient_id!==appointment.patient_id||order.dentist_id!==appointment.dentist_id)return null;
  }
  return {followUp:!!followUp,hours:marker[1]};
 }
 const order=await s.FollowUp.findByPk(job.reference_id,{transaction});
 if(order?.status!=='open'||Number(order.revision)!==Number(job.version))return null;
 const patient=await m.Patient.findByPk(order.patient_id,{attributes:['user_id'],transaction});
 return patient?.user_id===job.user_id?{}:null;
}
async function tick({now=new Date(),fault=null,reminders=null,limit=100,heartbeat=true}={}){
 require('../config/system-runtime-guard.cjs').assertSafe();
 let processed=0;
 const floor=reminders&&new Date(Math.max(reminders.cutoff.valueOf(),now.valueOf()-15*60000));
 const selection=reminders?{status:'pending',scheduled_at:{[Op.between]:[floor,now]},[Op.or]:[
  {event:'appointment_reminder',reference_type:'appointment'},
  {event:'follow_up_overdue',reference_type:'follow_up_order',created_at:{[Op.gte]:reminders.cutoff}},
 ]}:{event:{[Op.notIn]:['follow_up_email_confirmed','follow_up_email_reminder','account_welcome_email']},status:'pending',scheduled_at:{[Op.lte]:now}};
 for(let n=0;n<limit;n++){
 const found=await db.transaction(async transaction=>{
 const job=await s.Job.findOne({where:selection,order:reminders?[['scheduled_at','ASC'],['id','ASC']]:[['id','ASC']],transaction,lock:transaction.LOCK.UPDATE,skipLocked:true});if(!job)return false;
 const reminder=reminders?await eligibleReminder(job,transaction,now):null;
 if(reminders?!reminder:!await validJob(job,transaction,now)){await job.update({status:'cancelled'},{transaction});return true;}
 const pref=await s.Preference.findOne({where:{user_id:job.user_id},transaction});
 const allowed=!(['follow_up_reminder','follow_up_overdue'].includes(job.event)&&pref?.follow_up_reminders===false)&&!(job.event==='appointment_reminder'&&pref?.appointment_reminders===false);
 let [title,message]=messages[job.event]||messages.appointment_changed;
 if(reminder?.hours){title=reminder.followUp?'Nhắc lịch tái khám':'Nhắc lịch khám';message='Còn khoảng '+reminder.hours+' giờ. Mở Lịch hẹn để xem ngày giờ và chuẩn bị.';}
 if(job.event==='follow_up_reminder'){const order=await s.FollowUp.findByPk(job.reference_id,{transaction});message=await followUpMessage(order,transaction);}
 const [delivery]=await s.Delivery.findOrCreate({where:{delivery_key:job.id+':in_app'},defaults:{job_id:job.id,channel:'in_app'},transaction});
 if(allowed&&pref?.in_app!==false){
 await m.Notification.findOrCreate({where:{dedupe_key:job.dedupe_key},defaults:{user_id:job.user_id,type:job.event==='appointment_reminder'?'appointment_reminder':['appointment_confirmed','follow_up_appointment_confirmed'].includes(job.event)?'appointment_confirmed':job.event==='appointment_cancelled'?'appointment_cancelled':'system',title,message,reference_type:job.reference_type,reference_id:job.reference_id},transaction});
 await delivery.update({status:'sent',attempts:1,receipt:'in_app:'+job.id},{transaction});
 }else await delivery.update({status:'skipped'},{transaction});
 if(!reminders&&process.env.EXTERNAL_NOTIFICATIONS_ENABLED==='true'&&allowed&&pref?.push){const devices=await s.Device.findAll({where:{user_id:job.user_id,active:true},transaction});for(const d of devices)await s.Delivery.findOrCreate({where:{delivery_key:job.id+':push:'+d.id},defaults:{job_id:job.id,channel:'push',device_id:d.id,next_attempt:now},transaction});}
 await job.update({status:'done'},{transaction});return true;
 });if(!found)break;processed++;
 }
 for(let n=0;!reminders&&n<100;n++){
 const found=await db.transaction(async transaction=>{
 const delivery=await s.Delivery.findOne({where:{channel:'push',status:{[Op.in]:['pending','retry']},next_attempt:{[Op.lte]:now}},transaction,lock:transaction.LOCK.UPDATE,skipLocked:true});if(!delivery)return false;
 const job=await s.Job.findByPk(delivery.job_id,{transaction}),device=await s.Device.findByPk(delivery.device_id,{transaction});
 const pref=await s.Preference.findOne({where:{user_id:job.user_id},transaction});
 if(process.env.EXTERNAL_NOTIFICATIONS_ENABLED!=='true'||!device?.active||device.user_id!==job.user_id||!pref?.push||!await validJob(job,transaction)||(job.event==='follow_up_reminder'&&!pref.follow_up_reminders)||(job.event==='appointment_reminder'&&!pref.appointment_reminders)){await delivery.update({status:'skipped'},{transaction});return true;}
 const attempts=delivery.attempts+1;
 // Deliberately no network transport. Tokens are never sent to Expo/FCM/APNs.
 if(fault==='DeviceNotRegistered'){await device.update({active:false},{transaction});await delivery.update({status:'failed',attempts,error_code:fault},{transaction});}
 else if(fault==='Transient'){await delivery.update({status:attempts>=3?'failed':'retry',attempts,error_code:fault,next_attempt:new Date(now.getTime()+60000*2**attempts)},{transaction});}
 else await delivery.update({status:'sent',attempts,error_code:null,receipt:'mock:push:'+crypto.randomUUID()},{transaction});
 return true;
 });if(!found)break;
 }
 if(heartbeat)await s.Setting.upsert({key:'worker_heartbeat',value:{at:new Date().toISOString(),processed,transport:'in_app_only'}});return {processed,transport:'in_app_only'};
}
module.exports={fail,id,date,text,need,has,audit,scope,queue,scheduleOrder,proposeFollowUp,finishLinkedFollowUp,notifyFollowUp,invalidateOrder,linkBooking,appointmentEvent,tick,messages};
