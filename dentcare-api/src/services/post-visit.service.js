'use strict';
const {Op}=require('sequelize');
const m=require('../models');
const access=require('./rbac.service');
const {billingWorkflowEnabled}=require('../utils/invoice-payment');
const {generateTimestampCode}=require('../utils/helpers');
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
function links(record,appointment){
 if(!appointment||Number(record.appointment_id)!==appointment.id||record.patient_id!==appointment.patient_id||record.dentist_id!==appointment.dentist_id)fail('Bệnh án không khớp bệnh nhân, bác sĩ hoặc lịch khám',409);
}
// All visit mutations acquire doctor -> appointment -> record, including invoicing.
async function lockRecord(id,transaction){
 const initial=await m.MedicalRecord.findByPk(id,{transaction});
 if(!initial)fail('Không tìm thấy bệnh án',404);
 await m.User.findByPk(initial.dentist_id,{transaction,lock:transaction.LOCK.UPDATE});
 const appointment=initial.appointment_id?await m.Appointment.findByPk(initial.appointment_id,{transaction,lock:transaction.LOCK.UPDATE}):null;
 const record=await m.MedicalRecord.findByPk(id,{transaction,lock:transaction.LOCK.UPDATE});
 if(!record||record.dentist_id!==initial.dentist_id||record.appointment_id!==initial.appointment_id)fail('Bệnh án vừa thay đổi. Vui lòng tải lại.',409);
 if(record.appointment_id)links(record,appointment);
 return {record,appointment};
}
async function completeVisit(req,record,transaction){
 if(req.rbac&&!access.has(req,'appointments.update'))fail('Chưa có quyền hoàn thành lịch khám',403);
 if(!req.userRoles.includes('dentist')||record.dentist_id!==req.user.id)fail('Chỉ bác sĩ phụ trách được xác nhận hoàn thành khám',403);
 const appointment=await m.Appointment.findByPk(record.appointment_id,{transaction,lock:transaction.LOCK.UPDATE});
 links(record,appointment);
 if(record.status!=='completed'||!record.diagnosis?.trim())fail('Vui lòng hoàn thiện bệnh án và chẩn đoán trước khi kết thúc khám');
 if(appointment.status==='completed')return appointment;
 if(appointment.status!=='in_progress')fail('Chỉ hoàn thành lượt khám đang khám',409);
 if(record.follow_up_date && record.follow_up_date<record.visit_date)fail('Ngày tái khám không được trước ngày khám');
 await appointment.update({status:'completed'},{transaction});
 await require('./appointment-workflow.service').record(req,appointment,'complete',transaction);
 const system=require('./system.service');
 const care=require('./treatment-plan.service').enabled();
 await system.appointmentEvent(req,appointment,transaction,care?'appointment_completed':'appointment_changed');
 if(care){await system.finishLinkedFollowUp(req,record,transaction);if(record.follow_up_date)await system.proposeFollowUp(req,record,transaction);}
 if(billingWorkflowEnabled())await createInvoice(req,record.id,transaction,{automatic:true});
 return appointment;
}
async function createInvoice(req,recordId,transaction,{automatic=false}={}){
 const body=automatic?{}:req.body;
 const {record,appointment}=await lockRecord(recordId,transaction);
 links(record,appointment);
 if(body.patient_id!==undefined&&Number(body.patient_id)!==record.patient_id)fail('Liên kết không thuộc bệnh nhân');
 if(body.appointment_id!=null&&Number(body.appointment_id)!==appointment.id)fail('Lịch khám không khớp bệnh án');
 if(record.status!=='completed')fail('Bệnh án chưa hoàn thiện');
 if(appointment.status!=='completed')fail('Ca khám chưa hoàn thành');
 const existing=await m.Invoice.findOne({where:{[Op.or]:[{medical_record_id:record.id},{appointment_id:appointment.id}]},transaction});
 if(existing&&automatic)return existing;
 if(existing)fail('Lượt khám đã có hóa đơn',409);
 const treatments=await m.TreatmentDetail.findAll({where:{medical_record_id:record.id,status:'completed'},include:[{association:'service'}],transaction});
 if(!treatments.length&&automatic)return null;
 if(!treatments.length)fail('Chưa có dịch vụ đã thực hiện');
 const cents=value=>Math.round(Number(value)*100);
 for(const t of treatments){if(!t.service||!Number.isInteger(Number(t.quantity))||Number(t.quantity)<1||!Number.isFinite(Number(t.unit_price))||Number(t.unit_price)<0||!Number.isFinite(Number(t.total_price))||Number(t.total_price)<0)fail('Chi tiết điều trị không hợp lệ');}
 const subtotal=treatments.reduce((sum,t)=>sum+cents(t.total_price),0)/100;
 const discount=Number(body.discount_amount??0);
 if(!Number.isFinite(discount)||discount<0||cents(discount)>cents(subtotal))fail('Giảm giá không hợp lệ');
 const invoice=await m.Invoice.create({invoice_code:generateTimestampCode('HD'),patient_id:record.patient_id,appointment_id:appointment.id,medical_record_id:record.id,cashier_id:automatic?null:req.user.id,subtotal,discount_amount:discount,total_amount:(cents(subtotal)-cents(discount))/100,notes:body.notes,payment_status:'unpaid',paid_amount:0},{transaction});
 await m.InvoiceItem.bulkCreate(treatments.map(t=>({invoice_id:invoice.id,service_id:t.service_id,description:t.service.name,quantity:t.quantity,unit_price:t.unit_price,discount_percent:t.discount_percent,total_price:t.total_price})),{transaction,validate:true});
 if(billingWorkflowEnabled()){
  if(cents(invoice.total_amount)===0)await require('./payment-workflow.service').settle(req,invoice,transaction,{free:true});
  else if(automatic){
   const cashiers=await m.User.findAll({attributes:['id'],where:{is_active:true},include:[{association:'roles',attributes:[],where:{name:'cashier'}}],transaction});
   for(const cashier of cashiers){
    if(access.enabled()&&!(await access.load(cashier.id,transaction)).permissions.includes('invoices.view'))continue;
    await m.Notification.findOrCreate({where:{dedupe_key:'invoice-ready:'+invoice.id+':'+cashier.id},defaults:{user_id:cashier.id,type:'system',title:'Hóa đơn chờ thanh toán',message:invoice.invoice_code,reference_id:invoice.id,reference_type:'invoice'},transaction});
   }
  }
 }
 return invoice;
}
module.exports={links,lockRecord,completeVisit,createInvoice};
