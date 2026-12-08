'use strict';
const crypto=require('node:crypto');
const EVENTS=['follow_up_email_confirmed','follow_up_email_reminder'];
const WELCOME_EVENT='account_welcome_email';
const emailOk=value=>typeof value==='string'&&/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(value);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function config(env=process.env){
 const followUpEnabled=env.FOLLOW_UP_EMAIL_ENABLED==='true',welcomeEnabled=env.WELCOME_EMAIL_ENABLED==='true';
 const enabled=followUpEnabled||welcomeEnabled,transport=env.FOLLOW_UP_EMAIL_TRANSPORT||'smtp';
 const days=Number(env.FOLLOW_UP_EMAIL_DAYS_BEFORE||1),port=Number(env.EMAIL_PORT||587);
 if(!Number.isInteger(days)||days<1||days>30)throw Error('FOLLOW_UP_EMAIL_DAYS_BEFORE must be 1..30');
 if(enabled){
  if(env.NODE_ENV==='test'&&transport!=='mock')throw Error('SAFETY: tests cannot use SMTP');
  if(transport==='mock'&&env.NODE_ENV!=='test')throw Error('SAFETY: mock follow-up email is test-only');
  if(!['smtp','mock'].includes(transport))throw Error('Unsupported follow-up email transport');
  if(transport==='smtp'&&(!emailOk(env.EMAIL_USER)||!env.EMAIL_PASS||![465,587].includes(port)))throw Error('Configure EMAIL_USER, EMAIL_PASS and SMTP port 465/587 locally');
 }
 return {enabled,followUpEnabled,welcomeEnabled,transport,days,port};
}
function reminderAt(day,days=1){const date=new Date(day+'T09:00:00+07:00');if(!Number.isFinite(date.getTime()))throw Error('Invalid follow-up date');return new Date(date.getTime()-days*86400000);}
function buildMessage({to,patientName,doctorName,dueFrom,dueUntil,event,orderId,revision,appointmentDate,appointmentTime,appointmentStatus},env=process.env){
 if(!emailOk(to))throw Error('Invalid recipient email');
 const format=value=>String(value).split('-').reverse().join('/');
 const reminder=event===EVENTS[1],subject=reminder?'DentCare - Nhắc lịch tái khám':'DentCare - Bác sĩ đã xác nhận chỉ định tái khám';
 const range=appointmentDate?format(appointmentDate)+(appointmentTime?' lúc '+appointmentTime.slice(0,5):''):format(dueFrom)+(dueUntil&&dueUntil!==dueFrom?' – '+format(dueUntil):'');
 const guidance=appointmentDate?(appointmentStatus==='confirmed'?'Giờ hẹn đã được phòng khám xác nhận. Vui lòng mở DentCare để xem thông tin mới nhất.':'Lịch hẹn đang chờ phòng khám xác nhận. Vui lòng mở DentCare để theo dõi.'):'Đây là ngày dự kiến, chưa phải giờ hẹn đã xác nhận. Vui lòng mở DentCare để đặt lịch và xem thông tin mới nhất.';
 let link='';try{const u=new URL('/tai-kham',env.CLIENT_PUBLIC_URL);if(u.protocol==='https:'&&!u.username&&!u.password)link=u.href;}catch{}
 const text=['Xin chào '+patientName+',',reminder?'Đã gần đến thời gian tái khám theo chỉ định của bác sĩ.':'Bác sĩ đã xác nhận chỉ định tái khám của bạn.','Ngày tái khám dự kiến: '+range+'.','Bác sĩ: '+doctorName+'.',guidance,...(link?[link]:[]),'DentCare - Chăm sóc nụ cười của bạn'].join('\n\n');
 const html='<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#183b42"><h1 style="color:#087f79">DentCare</h1><h2>'+escape(subject.replace('DentCare - ',''))+'</h2><p>Xin chào '+escape(patientName)+',</p><p>'+escape(reminder?'Đã gần đến thời gian tái khám của bạn.':'Bác sĩ đã xác nhận chỉ định tái khám của bạn.')+'</p><div style="padding:20px;background:#eef7f3;border-radius:12px"><p><strong>Ngày dự kiến:</strong> '+escape(range)+'</p><p><strong>Bác sĩ:</strong> '+escape(doctorName)+'</p></div><p>'+escape(guidance)+'</p>'+(link?'<a href="'+escape(link)+'">Xem chỉ định tái khám</a>':'')+'<p style="color:#60777a">Email tự động từ DentCare.</p></div>';
 return {from:{name:'DentCare',address:env.EMAIL_USER||'no-reply@example.test'},to:{address:to},subject,text,html,messageId:'<followup-'+orderId+'-'+revision+'-'+(reminder?'reminder':'confirmed')+'@'+((env.EMAIL_USER||'no-reply@example.test').split('@')[1])+ '>'};
}
async function bookedAppointment(order,transaction){
 if(order.status!=='booked')return null;
 const s=require('../models/System'),m=require('../models');
 const link=await s.Link.findOne({where:{order_id:order.id,active:true},transaction});
 return link?m.Appointment.findByPk(link.appointment_id,{transaction}):null;
}
async function enqueue(order,event,transaction,{now=new Date(),env=process.env}={}){
 const settings=config(env);if(!settings.followUpEnabled)return {queued:false,reason:'disabled'};
 const m=require('../models'),s=require('../models/System');
 const patient=await m.Patient.findByPk(order.patient_id,{transaction});
 const user=patient?.user_id?await m.User.findByPk(patient.user_id,{transaction}):null;
 if(!user?.is_active||!emailOk(user.email))return {queued:false,reason:'no_active_recipient'};
 const preference=await s.Preference.findOne({where:{user_id:user.id},transaction});
 if(event===EVENTS[1]&&preference?.follow_up_reminders===false)return {queued:false,reason:'reminders_disabled'};
 const appointment=event===EVENTS[1]?await bookedAppointment(order,transaction):null;
 if(order.status==='booked'&&event===EVENTS[1]&&(!appointment||!['pending','confirmed'].includes(appointment.status)))return {queued:false,reason:'no_active_appointment'};
 const scheduled=event===EVENTS[1]?reminderAt(appointment?.appointment_date||order.due_from,settings.days):now;
 if(event===EVENTS[1]&&scheduled<=now)return {queued:false,reason:'reminder_window_passed'};
 const key=[event,order.id,order.revision,user.id].join(':')+(appointment?':appointment:'+appointment.id+':'+appointment.appointment_date:'');
 if(appointment){const {Op}=require('sequelize');await s.Job.update({status:'cancelled'},{where:{event,reference_type:'follow_up_order',reference_id:order.id,user_id:user.id,status:'pending',dedupe_key:{[Op.ne]:key}},transaction});}
 const [job,created]=await s.Job.findOrCreate({where:{dedupe_key:key},defaults:{user_id:user.id,event,reference_type:'follow_up_order',reference_id:order.id,version:order.revision,scheduled_at:scheduled},transaction});
 if(!created&&event===EVENTS[1]&&job.status==='pending'&&new Date(job.scheduled_at).getTime()!==scheduled.getTime())await job.update({scheduled_at:scheduled},{transaction});
 return {queued:true,created,jobId:job.id};
}
async function rescheduleBooked(appointment,transaction){
 if(!config().followUpEnabled)return;
 const s=require('../models/System');
 const links=await s.Link.findAll({where:{appointment_id:appointment.id,active:true},transaction});
 for(const link of links){const order=await s.FollowUp.findByPk(link.order_id,{transaction});if(order?.status==='booked')await enqueue(order,EVENTS[1],transaction);}
}
function buildWelcome({to,name,userId},env=process.env){
 if(!emailOk(to))throw Error('Invalid recipient email');
 const subject='DentCare - Cảm ơn bạn đã đăng ký';
 const text='Xin chào '+name+',\n\nCảm ơn bạn đã đăng ký tài khoản DentCare. Tài khoản của bạn đã được tạo thành công. Bạn có thể đặt lịch khám, theo dõi hồ sơ, hóa đơn và thông báo tái khám trên Website hoặc ứng dụng DentCare.\n\nNếu bạn không thực hiện đăng ký này, vui lòng liên hệ phòng khám để được hỗ trợ.\n\nDentCare - Chăm sóc nụ cười của bạn';
 const html='<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#183b42"><h1 style="color:#087f79">DentCare</h1><h2>Chào mừng bạn đến với DentCare</h2><p>Xin chào '+escape(name)+',</p><p>Cảm ơn bạn đã đăng ký tài khoản DentCare. Tài khoản của bạn đã được tạo thành công.</p><p>Bạn có thể đặt lịch khám, theo dõi hồ sơ, hóa đơn và thông báo tái khám trên Website hoặc ứng dụng DentCare.</p><p>Nếu bạn không thực hiện đăng ký này, vui lòng liên hệ phòng khám để được hỗ trợ.</p><p style="color:#60777a">DentCare - Chăm sóc nụ cười của bạn</p></div>';
 return {from:{name:'DentCare',address:env.EMAIL_USER||'no-reply@example.test'},to:{address:to},subject,text,html,messageId:'<welcome-'+userId+'@'+(env.EMAIL_USER||'no-reply@example.test').split('@')[1]+'>'};
}
async function enqueueWelcome(user,transaction,{env=process.env}={}){
 if(!config(env).welcomeEnabled)return {queued:false,reason:'disabled'};
 if(!user?.is_active||!emailOk(user.email))return {queued:false,reason:'no_active_recipient'};
 const s=require('../models/System');
 const [job,created]=await s.Job.findOrCreate({where:{dedupe_key:WELCOME_EVENT+':'+user.id},defaults:{user_id:user.id,event:WELCOME_EVENT,reference_type:'user',reference_id:user.id,version:1,scheduled_at:new Date()},transaction});
 return {queued:true,created,jobId:job.id};
}
async function tick({now=new Date(),send,env=process.env,limit=20}={}){
 require('../config/system-runtime-guard.cjs').assertSafe(env);
 const settings=config(env);if(!settings.enabled)return {sent:0,failed:0,skipped:0,disabled:true};
 const m=require('../models'),s=require('../models/System'),db=m.sequelize,{Op}=require('sequelize');
 let transporter;const deliver=send|| (async message=>{transporter??=require('nodemailer').createTransport(settings.transport==='mock'?{jsonTransport:true}:{host:env.EMAIL_HOST||'smtp.gmail.com',port:settings.port,secure:settings.port===465,requireTLS:settings.port===587,auth:{user:env.EMAIL_USER,pass:env.EMAIL_PASS},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,logger:false,debug:false});return transporter.sendMail(message)});
 const enabledEvents=[...(settings.followUpEnabled?EVENTS:[]),...(settings.welcomeEnabled?[WELCOME_EVENT]:[])];
 const candidates=await s.Job.findAll({where:{event:{[Op.in]:enabledEvents},status:'pending',scheduled_at:{[Op.lte]:now}},order:[['id','ASC']],limit});
 const result={sent:0,failed:0,skipped:0};
 try{for(const candidate of candidates){
  const connection=await db.connectionManager.getConnection({type:'WRITE'}),raw=connection.promise();
  const lock='dc.fu.email.'+crypto.createHash('sha256').update(db.getDatabaseName()).digest('hex').slice(0,12)+'.'+candidate.id;
  let locked=false;
  try{
   const [[got]]=await raw.query('SELECT GET_LOCK(?,0) acquired',[lock]);if(!got.acquired)continue;locked=true;
   const job=await s.Job.findByPk(candidate.id);if(!job||job.status!=='pending'||job.scheduled_at>now)continue;
   const welcome=job.event===WELCOME_EVENT;
   const order=welcome?null:await s.FollowUp.findByPk(job.reference_id),patient=welcome?await m.Patient.findOne({where:{user_id:job.user_id}}):order?await m.Patient.findByPk(order.patient_id):null;
   const user=patient?.user_id?await m.User.findByPk(patient.user_id,welcome?{include:[{association:'roles',attributes:['name'],through:{attributes:[]}}]}:{}):null;
   const preference=await s.Preference.findOne({where:{user_id:job.user_id}});
   const appointment=order?.status==='booked'?await bookedAppointment(order):null;
   const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
   const stateValid=order&&(order.status==='open'||order.status==='booked'&&appointment&&['pending','confirmed'].includes(appointment.status));
   const dateValid=order&&(appointment?appointment.appointment_date>=day:order.due_until>=day);
   const valid=welcome?(job.reference_type==='user'&&job.reference_id===job.user_id&&user?.is_active&&emailOk(user.email)&&user.roles?.length>0&&user.roles.every(r=>['customer','patient'].includes(r.name.toLowerCase()))):(job.reference_type==='follow_up_order'&&stateValid&&dateValid&&Number(order.revision)===Number(job.version)&&patient?.user_id===job.user_id&&user?.is_active&&emailOk(user.email)&&!(job.event===EVENTS[1]&&preference?.follow_up_reminders===false));
   if(!valid){await job.update({status:'cancelled'});result.skipped++;continue;}
   if(job.event===EVENTS[1]){const due=reminderAt(appointment?.appointment_date||order.due_from,settings.days);if(due>now){await job.update({scheduled_at:due});continue;}}
   const doctor=order?await m.User.findByPk(order.dentist_id):null;
   try{
    const message=welcome?buildWelcome({to:user.email,name:user.full_name,userId:user.id},env):buildMessage({to:user.email,patientName:user.full_name,doctorName:doctor?.full_name||'Bác sĩ DentCare',dueFrom:order.due_from,dueUntil:order.due_until,event:job.event,orderId:order.id,revision:order.revision,appointmentDate:appointment?.appointment_date,appointmentTime:appointment?.start_time,appointmentStatus:appointment?.status},env);
    const info=await deliver(message);if(settings.transport==='smtp'&&!info?.accepted?.length)throw Object.assign(Error('SMTP did not accept recipient'),{code:'EENVELOPE'});
    await job.update({status:'done'});result.sent++;
   }catch(error){
    await job.update({status:'failed'});result.failed++;
    const code=['EAUTH','ECONNECTION','ETIMEDOUT','ESOCKET','EENVELOPE','EMESSAGE'].includes(error.code)?error.code:'SEND_FAILED';
    await s.Audit.create({actor_id:null,action:welcome?'account.email.failed':'follow_up.email.failed',target_type:welcome?'user':'follow_up_order',target_id:welcome?user.id:order.id,details:{job_id:job.id,event:job.event,error_code:code},request_id:crypto.randomUUID(),outcome:'failure'});
   }
  }finally{if(locked)await raw.query('SELECT RELEASE_LOCK(?)',[lock]);await db.connectionManager.releaseConnection(connection);}
 }}finally{transporter?.close?.();}
 return result;
}
module.exports={EVENTS,WELCOME_EVENT,config,reminderAt,buildMessage,buildWelcome,enqueue,enqueueWelcome,rescheduleBooked,tick};