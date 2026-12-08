'use strict';

const {randomUUID}=require('node:crypto');
const {QueryTypes}=require('sequelize');
const {Invoice,Patient,Notification,Appointment,sequelize}=require('../models');
const {SIMULATION_PREFIX,billingWorkflowEnabled}=require('../utils/invoice-payment');
const {audit}=require('./system.service');

const select=(sql,replacements,transaction)=>sequelize.query(sql,{replacements,transaction,type:QueryTypes.SELECT});
const write=(sql,replacements,transaction)=>sequelize.query(sql,{replacements,transaction});
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const cents=amount=>Math.round(Number(amount)*100);
const remaining=invoice=>cents(invoice.total_amount)-cents(invoice.paid_amount);
const active=invoice=>['unpaid','partial'].includes(invoice.payment_status);
const expiredAt=()=>new Date(Date.now()+5*60*1000);

async function lock(id,transaction){
 if(!billingWorkflowEnabled())fail('Chưa bật quy trình thanh toán mới',503);
 const invoice=await Invoice.findByPk(id,{transaction,lock:transaction.LOCK.UPDATE});
 if(!invoice)fail('Không tìm thấy hóa đơn',404);
 if(!active(invoice))fail('Hóa đơn đã được xử lý',409);
 return invoice;
}
async function closePending(invoice,transaction){
 await write("UPDATE invoice_transactions SET status=IF(expires_at<=UTC_TIMESTAMP(3),'expired','failed'),processed_at=UTC_TIMESTAMP(3) WHERE invoice_id= ? AND status='pending'",[invoice.id],transaction);
}
async function insert(invoice,fields,transaction){
 const row={code:randomUUID(),invoice_id:invoice.id,...fields};
 await write('INSERT INTO invoice_transactions (invoice_id,code,method,status,simulated,amount,received_amount,change_amount,cashier_id,expires_at,processed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
  [invoice.id,row.code,row.method,row.status,row.simulated,row.amount,row.received_amount??null,row.change_amount??null,row.cashier_id??null,row.expires_at??null,row.processed_at??null],transaction);
 return row;
}
async function finish(req,invoice,payment,transaction){
 const simulated=!!payment.simulated;
 await invoice.update({paid_amount:invoice.total_amount,payment_status:'paid',payment_method:payment.method==='zero'?null:payment.method,
  payment_date:payment.processed_at,cashier_id:payment.cashier_id,
  ...(simulated?{notes:SIMULATION_PREFIX+' Thanh toán QR mô phỏng.\n'+(invoice.notes||'')}:{}),
 },{transaction});
 if(invoice.appointment_id){
  const appointment=await Appointment.findByPk(invoice.appointment_id,{transaction});
  if(appointment?.status==='completed')await audit(req,'workflow.settle','appointment',appointment.id,{transaction_code:payment.code,simulated},transaction);
 }
 const patient=await Patient.findByPk(invoice.patient_id,{transaction});
 if(patient?.user_id)await Notification.findOrCreate({where:{dedupe_key:'invoice-settled:'+invoice.id+':'+patient.user_id},
  defaults:{user_id:patient.user_id,type:'system',title:simulated?'Đã xác nhận thanh toán mô phỏng':payment.method==='zero'?'Hóa đơn không phát sinh phí':'Thanh toán thành công',message:invoice.invoice_code,reference_type:'invoice',reference_id:invoice.id},transaction});
 return {invoice, payment};
}
async function settle(req,invoice,transaction,{free=false}={}){
 await require('./payos-payment.service').blockIfOpen(invoice,transaction);
 const method=free?'zero':req.body.payment_method;
 if(method==='bank_transfer'&&require('./payos-payment.service').enabled())fail('Chọn tạo QR payOS để xác nhận chuyển khoản');
 if(!['cash','bank_transfer','card','zero'].includes(method)||(!free&&method==='zero'))fail('Phương thức thanh toán không hợp lệ');
 const due=remaining(invoice);
 if(due<0||(free?due!==0:due<=0))fail('Dư nợ hóa đơn không hợp lệ',409);
 let received=null;
 if(method==='cash'){
  const value=req.body.received_amount;
  if(!['number','string'].includes(typeof value)||!/^\d{1,10}(?:\.\d{1,2})?$/.test(String(value))||cents(value)<due)fail('Số tiền khách đưa chưa đủ hoặc không hợp lệ');
  received=cents(value);
 }
 await closePending(invoice,transaction);
 const row=await insert(invoice,{method,status:'success',simulated:false,amount:due/100,received_amount:received===null?null:received/100,change_amount:received===null?null:(received-due)/100,cashier_id:free?null:req.user.id,processed_at:new Date()},transaction);
 return finish(req,invoice,row,transaction);
}
async function createQr(req,invoice,transaction){
 if(require('./payos-payment.service').enabled())fail('Hãy chọn Chuyển khoản (VietQR payOS) để tạo mã QR',409);
 if(remaining(invoice)<=0||cents(invoice.paid_amount)>0)fail('QR mô phỏng chỉ dùng cho hóa đơn chưa nhận tiền',409);
 await closePending(invoice,transaction);
 const row=await insert(invoice,{method:'qr_code',status:'pending',simulated:true,amount:remaining(invoice)/100,cashier_id:req.user.id,expires_at:expiredAt()},transaction);
 const payload=JSON.stringify({type:'DentCare payment simulation',invoice:invoice.invoice_code,transaction:row.code,amount:row.amount,currency:'VND'});
 return {...row,qr_image:await require('qrcode').toDataURL(payload)};
}
async function resolveQr(req,invoice,transaction){
 if(req.body.status==='success'&&require('./payos-payment.service').enabled())fail('Không thể xác nhận QR mô phỏng khi payOS đang bật',409);
 await require('./payos-payment.service').blockIfOpen(invoice,transaction);
 const {code}=req.params;
 if(!/^[0-9a-f-]{36}$/.test(code)||!['success','failed'].includes(req.body.status))fail('Giao dịch hoặc trạng thái không hợp lệ');
 const [row]=await select("SELECT * FROM invoice_transactions WHERE invoice_id= ? AND code= ? AND method='qr_code' FOR UPDATE",[invoice.id,code],transaction);
 if(!row||row.status!=='pending')fail('Giao dịch không còn chờ xử lý',409);
 const now=new Date(), expired=new Date(row.expires_at)<=now;
 const status=expired?'expired':req.body.status;
 if(status==='success'&&remaining(invoice)!==cents(row.amount))fail('Dư nợ hóa đơn đã thay đổi',409);
 await write('UPDATE invoice_transactions SET status= ?,cashier_id= ?,processed_at= ? WHERE id= ?',[status,req.user.id,now,row.id],transaction);
 const payment={...row,status,cashier_id:req.user.id,processed_at:now};
 if(status!=='success')return {payment};
 return finish(req,invoice,payment,transaction);
}
async function receipt(invoice,transaction){
 if(!billingWorkflowEnabled())return null;
 const [row]=await select("SELECT code,method,amount,simulated,received_amount,change_amount,processed_at FROM invoice_transactions WHERE invoice_id= ? AND status='success' ORDER BY id DESC LIMIT 1",[invoice.id],transaction);
 return row||null;
}

async function discount(req,invoice,transaction){
 await require('./payos-payment.service').blockIfOpen(invoice,transaction);
 const {discount_amount,discount_percent}=req.body;
 const percentMode=discount_percent!==undefined;
 const value=percentMode?discount_percent:discount_amount;
 if(percentMode&&discount_amount!==undefined)fail('Chỉ chọn một cách giảm giá');
 if(!['number','string'].includes(typeof value)||!/^\d{1,10}(?:\.\d{1,2})?$/.test(String(value)))fail('Giảm giá không hợp lệ');
 if(percentMode&&Number(value)>100)fail('Phần trăm giảm giá phải từ 0 đến 100');
 const subtotal=cents(invoice.subtotal);
 const reduction=percentMode?Math.round(subtotal*cents(value)/10000):cents(value);
 const total=subtotal-reduction+cents(invoice.tax_amount);
 if(reduction>subtotal||cents(invoice.paid_amount)!==0||total<0)fail('Giảm giá vượt giới hạn hoặc hóa đơn đã nhận tiền',409);
 await closePending(invoice,transaction);
 await invoice.update({discount_amount:reduction/100,total_amount:total/100},{transaction});
 await audit(req,'invoice.discount','invoice',invoice.id,{discount_amount:reduction/100},transaction);
 if(total===0)return settle(req,invoice,transaction,{free:true});
 return {invoice};
}
async function list(query){
 const page=Number(query.page)||1, limit=Number(query.limit)||15;
 const conditions=[], args=[];
 if(query.search){
  conditions.push('(i.invoice_code LIKE ? OR p.full_name LIKE ? OR p.phone LIKE ? OR p.patient_code LIKE ?)');
  args.push(...Array(4).fill('%'+query.search+'%'));
 }
 if(query.start_date){conditions.push('COALESCE(t.processed_at,t.created_at)>= ?');args.push(new Date(query.start_date+'T00:00:00+07:00'));}
 if(query.end_date){conditions.push('COALESCE(t.processed_at,t.created_at)<= ?');args.push(new Date(query.end_date+'T23:59:59.999+07:00'));}
 const status="CASE WHEN t.status='pending' AND t.expires_at<=UTC_TIMESTAMP(3) THEN 'expired' ELSE t.status END";
 if(['pending','success','expired','failed'].includes(query.status)){conditions.push(status+'= ?');args.push(query.status);}
 const from=' FROM invoice_transactions t JOIN invoices i ON i.id=t.invoice_id JOIN patients p ON p.id=i.patient_id'+(conditions.length?' WHERE '+conditions.join(' AND '):'');
 const [count]=await select('SELECT COUNT(*) AS total'+from,args);
 const rows=await select('SELECT t.code,t.invoice_id,t.method,'+status+' AS status,t.simulated,t.amount,t.created_at,t.processed_at,i.invoice_code,p.full_name'+from+' ORDER BY t.id DESC LIMIT ? OFFSET ?',[...args,limit,(page-1)*limit]);
 return {rows,meta:{page,total:Number(count.total),totalPages:Math.ceil(Number(count.total)/limit)}};
}

async function dailyRevenue(start,end){
 const [newPayments]=await select("SELECT COALESCE(SUM(amount),0) AS total FROM invoice_transactions WHERE status='success' AND simulated=0 AND processed_at>= ? AND processed_at< ?",[start,end]);
 const [legacy]=await select("SELECT COALESCE(SUM(i.total_amount),0) AS total FROM invoices i WHERE i.payment_status='paid' AND i.payment_date>= ? AND i.payment_date< ? AND (i.notes IS NULL OR LEFT(i.notes,?)<> ?) AND NOT EXISTS(SELECT 1 FROM invoice_transactions t WHERE t.invoice_id=i.id AND t.status='success')",[start,end,SIMULATION_PREFIX.length,SIMULATION_PREFIX]);
 return (cents(newPayments.total)+cents(legacy.total))/100;
}
async function recordBankTransfer(req,invoice,{amount,cashierId},transaction){
 if(!active(invoice)||remaining(invoice)!==cents(amount))fail('Dư nợ hóa đơn đã thay đổi',409);
 await closePending(invoice,transaction);
 const row=await insert(invoice,{method:'bank_transfer',status:'success',simulated:false,amount,cashier_id:cashierId,processed_at:new Date()},transaction);
 return finish(req,invoice,row,transaction);
}
module.exports={recordBankTransfer,lock,settle,createQr,resolveQr,receipt,discount,list,dailyRevenue};
