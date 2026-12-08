'use strict';
const access=require('../services/rbac.service');
const router=require('express').Router();
const {Op}=require('sequelize');
const {realPaymentWhere,billingWorkflowEnabled}=require('../utils/invoice-payment');
const {Appointment,Schedule,MedicalRecord,Invoice,Patient,Notification}=require('../models');
const {authenticate,authorize}=require('../middlewares/auth.middleware');
const atomic=require('../middlewares/atomic.middleware');
const {successResponse,errorResponse,clinicDate}=require('../utils/helpers');
const wrap=fn=>async(req,res,next)=>{try{await fn(req,res)}catch(e){next(e)}};
router.use(authenticate);
// Portal membership and resource permissions are independent requirements.
router.use((req,res,next)=>{const role=req.path.startsWith('/doctor/')?'dentist':req.path.startsWith('/cashier/')?'cashier':null;if(role&&!req.userRoles.some(r=>[role,'admin'].includes(r)))return errorResponse(res,'Không có quyền truy cập cổng này',403);next();});
router.get('/doctor/dashboard',authorize('dentist','admin'),wrap(async(req,res)=>{
 const date=clinicDate(),where={dentist_id:req.user.id,appointment_date:date};
 const appointments=req.rbac&&!access.has(req,'appointments.view')?[]:await Appointment.findAll({where,include:[{association:'patient',attributes:['id','full_name','patient_code']}],order:[['start_time','ASC']]});
 const workflowAppointments=await require('../services/appointment-workflow.service').histories(appointments);
 const schedules=req.rbac&&!access.has(req,'schedules.view')?[]:await Schedule.findAll({where:{dentist_id:req.user.id,work_date:date},order:[['start_time','ASC']]});
 const notifications=await Notification.findAll({where:{user_id:req.user.id,is_read:false},limit:5,order:[['created_at','DESC']]});
 const now=new Date(),time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
 successResponse(res,{date,appointments:workflowAppointments,schedules,notifications,stats:{appointments:appointments.length,patients:new Set(appointments.filter(a=>!['cancelled','no_show'].includes(a.status)).map(a=>a.patient_id)).size,completed:appointments.filter(a=>a.status==='completed').length,waiting:appointments.filter(a=>a.status==='checked_in').length,in_progress:appointments.filter(a=>a.status==='in_progress').length},next:appointments.find(a=>a.start_time>=time&&!['completed','cancelled','no_show'].includes(a.status))||null});
}));
router.get('/cashier/dashboard',authorize('cashier','admin'),wrap(async(req,res)=>{
 const date=clinicDate(),start=new Date(date+'T00:00:00+07:00'),end=new Date(start.getTime()+86400000);
 const paidWhere={payment_status:'paid',payment_date:{[Op.gte]:start,[Op.lt]:end}};
 const [waiting,paid,revenue,recent]=await Promise.all([Invoice.count({where:{payment_status:{[Op.in]:['unpaid','partial']}}}),Invoice.count({where:paidWhere}),Invoice.sum('total_amount',{where:{...paidWhere,...realPaymentWhere()}}),Invoice.findAll({include:[{association:'patient',attributes:['id','full_name','patient_code']}],limit:8,order:[['created_at','DESC']]})]);
 const enabled=billingWorkflowEnabled();
 const pending=enabled?await Invoice.findAll({where:{payment_status:{[Op.in]:['unpaid','partial']}},include:[{association:'patient',attributes:['id','full_name','patient_code']}],limit:8,order:[['created_at','DESC']]}):[];
 successResponse(res,{date,billing_workflow:enabled,stats:{waiting,paid,revenue:enabled?await billing.dailyRevenue(start,end):Number(revenue||0),transactions:paid},recent,pending});
}));
// Only billing fields are exposed to cashiers, never diagnoses or prescriptions.
router.get('/cashier/billable-records',authorize('cashier','admin'),wrap(async(req,res)=>{
 const records=await MedicalRecord.findAll({attributes:['id','record_code','patient_id','appointment_id','visit_date'],where:{status:'completed'},include:[{association:'patient',attributes:['id','patient_code','full_name']},{association:'appointment',attributes:['status'],where:{status:'completed'}},{association:'treatments',where:{status:'completed'},include:[{association:'service',attributes:['id','name']}]}],order:[['visit_date','DESC']]});
 const billed=await Invoice.findAll({attributes:['medical_record_id','appointment_id'],raw:true});
 const ids=new Set(billed.map(i=>i.medical_record_id));
 const appointments=new Set(billed.map(i=>i.appointment_id).filter(Boolean));
 successResponse(res,records.filter(r=>!ids.has(r.id)&&!appointments.has(r.appointment_id)));
}));
router.post('/cashier/invoices/from-record/:id',authorize('cashier','admin'),atomic(async(req,res)=>{
 const invoice=await require('../services/post-visit.service').createInvoice(req,req.params.id,req.transaction);
 successResponse(res,invoice,'Đã lập hóa đơn từ điều trị',201);
}));
router.put('/cashier/invoices/:id/settle',authorize('cashier','admin'),atomic(async(req,res)=>{
 const transaction=req.transaction;
 if(billingWorkflowEnabled()){
  const workflow=require('../services/payment-workflow.service');
  const invoice=await workflow.lock(req.params.id,transaction);
  return successResponse(res,await workflow.settle(req,invoice,transaction,{free:Number(invoice.total_amount)===0}));
 }
 const invoice=await Invoice.findByPk(req.params.id,{transaction,lock:transaction.LOCK.UPDATE});
 if(!invoice)return errorResponse(res,'Không tìm thấy hóa đơn',404);
 if(!['unpaid','partial'].includes(invoice.payment_status))return errorResponse(res,'Hóa đơn đã thanh toán hoặc hoàn tiền',409);
 if(!['cash','bank_transfer','qr_code','card'].includes(req.body.payment_method))return errorResponse(res,'Phương thức không hợp lệ',400);
 await invoice.update({paid_amount:invoice.total_amount,payment_status:'paid',payment_method:req.body.payment_method,payment_date:new Date(),cashier_id:req.user.id},{transaction});
 const patient=await Patient.findByPk(invoice.patient_id,{transaction});
 if(patient?.user_id)await Notification.create({user_id:patient.user_id,type:'system',title:'Thanh toán thành công',message:'Hóa đơn '+invoice.invoice_code+' đã được thanh toán.',reference_id:invoice.id,reference_type:'invoice'},{transaction});
 successResponse(res,invoice,'Đã thanh toán toàn bộ dư nợ');
}));
// Acknowledge a simulated payment without collecting money or changing revenue.
router.put('/cashier/invoices/:id/confirm-simulation',authorize('cashier','admin'),atomic(async(req,res)=>{
 const transaction=req.transaction;
 const invoice=await Invoice.findByPk(req.params.id,{transaction,lock:transaction.LOCK.UPDATE});
 if(!invoice)return errorResponse(res,'Không tìm thấy hóa đơn',404);
 if(!invoice.simulation_confirmation_pending)return errorResponse(res,'Hóa đơn không chờ xác nhận mô phỏng',409);
 await invoice.update({cashier_id:req.user.id,notes:invoice.notes+'\nThu ngân #'+req.user.id+' xác nhận mô phỏng lúc '+new Date().toISOString()+'; không thu tiền thật.'},{transaction});
 const patient=await Patient.findByPk(invoice.patient_id,{transaction});
 if(patient?.user_id)await Notification.create({user_id:patient.user_id,type:'system',title:'Thu ngân đã xác nhận thanh toán mô phỏng',message:'Hóa đơn '+invoice.invoice_code+' đã được thu ngân xác nhận; không thu tiền thật.',reference_id:invoice.id,reference_type:'invoice'},{transaction});
 successResponse(res,invoice,'Đã xác nhận thanh toán mô phỏng');
}));
const billing=require('../services/payment-workflow.service');
const payos=require('../services/payos-payment.service');
router.get('/cashier/invoices/:id/bank-qr',authorize('cashier','admin'),wrap(async(req,res)=>successResponse(res,await payos.state(req.params.id))));
router.post('/cashier/invoices/:id/bank-qr',authorize('cashier','admin'),atomic(async(req,res)=>{
 const invoice=await billing.lock(req.params.id,req.transaction);
 return successResponse(res,await payos.start(req,invoice,req.transaction));
}));
router.post('/cashier/invoices/:id/bank-qr/check',authorize('cashier','admin'),atomic(async(req,res)=>successResponse(res,await payos.check(req,req.params.id,req.transaction))));
router.post('/cashier/invoices/:id/qr',authorize('cashier','admin'),atomic(async(req,res)=>{
 const invoice=await billing.lock(req.params.id,req.transaction);
 return successResponse(res,await billing.createQr(req,invoice,req.transaction),'Đã tạo QR mô phỏng',201);
}));
router.put('/cashier/invoices/:id/qr/:code',authorize('cashier','admin'),atomic(async(req,res)=>{
 const invoice=await billing.lock(req.params.id,req.transaction);
 return successResponse(res,await billing.resolveQr(req,invoice,req.transaction));
}));
router.put('/cashier/invoices/:id/discount',authorize('cashier','admin'),atomic(async(req,res)=>{
 const invoice=await billing.lock(req.params.id,req.transaction);
 return successResponse(res,await billing.discount(req,invoice,req.transaction));
}));
router.get('/cashier/transactions',authorize('cashier','admin'),wrap(async(req,res)=>{
 if(!billingWorkflowEnabled())return successResponse(res,{enabled:false,rows:[]});
 const result=await billing.list(req.query);
 return successResponse(res,{enabled:true,rows:result.rows},'OK',200,result.meta);
}));
module.exports=router;
