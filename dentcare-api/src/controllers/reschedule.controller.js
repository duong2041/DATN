 'use strict';
const {Appointment}=require('../models');const {availability}=require('../services/scheduling.service');const v=require('../services/system.service');
module.exports=async(req,res)=>{
 const t=req.transaction,id=v.id(req.params.id),initial=await Appointment.findByPk(id,{transaction:t});
 if(!initial)v.fail('Không tìm thấy lịch hẹn',404);
 await require('../models').User.findByPk(initial.dentist_id,{transaction:t,lock:t.LOCK.UPDATE});
 const a=await Appointment.findByPk(id,{transaction:t,lock:t.LOCK.UPDATE});
 if(!a||a.dentist_id!==initial.dentist_id)v.fail('Lịch hẹn vừa thay đổi',409);
 if(req.rbac?.staff){v.need(req,'appointments.update');if(req.userRoles.includes('dentist')&&a.dentist_id!==req.user.id)v.fail('Ngoài phạm vi phụ trách',403);}else{const p=await require('../models').Patient.findByPk(a.patient_id,{transaction:t});if(p?.user_id!==req.user.id)v.fail('Không tìm thấy lịch hẹn',404);}
 if(!['pending','confirmed'].includes(a.status))v.fail('Chỉ đổi lịch chưa khám',409);
 const day=v.date(req.body.appointment_date),time=req.body.start_time;if(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(time)||new Date(day+'T'+time+'+07:00')<=new Date())v.fail('Khung giờ không hợp lệ');
 const {slots}=await availability(a.dentist_id,day,t,a.id,Date.now());const slot=slots.find(x=>x.is_available&&x.time===time.slice(0,5));if(!slot)v.fail('Khung giờ không còn trống',409);
 await a.update({appointment_date:day,start_time:slot.time_full,end_time:slot.end_time,schedule_id:slot.schedule_id,status:'pending'},{transaction:t});
 await v.appointmentEvent(req,a,t,'appointment_changed');await v.audit(req,'appointment.reschedule','appointment',a.id,{appointment_date:day,start_time:time},t);res.json({success:true,data:a});
};
