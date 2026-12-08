'use strict';
const {createHmac,randomInt}=require('node:crypto');
const {QueryTypes}=require('sequelize');
const {sequelize,Invoice}=require('../models');
const billing=require('./payment-workflow.service');
const base='https://api-merchant.payos.vn/v2/payment-requests';
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const enabled=()=>process.env.DENTCARE_PAYOS_ENABLED==='true';
const select=(sql,args,transaction)=>sequelize.query(sql,{replacements:args,transaction,type:QueryTypes.SELECT});
const write=(sql,args,transaction)=>sequelize.query(sql,{replacements:args,transaction});
const latest=async(id,transaction)=>(await select('SELECT * FROM payos_invoice_links WHERE invoice_id = ? ORDER BY id DESC LIMIT 1',[id],transaction))[0];
const isOpen=row=>['pending','review'].includes(row?.status);
const amountDue=invoice=>(Math.round(Number(invoice.total_amount)*100)-Math.round(Number(invoice.paid_amount)*100))/100;

const normalizeName = value => String(value ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

function config(){
 if(!enabled())fail('Chuyển khoản tự động chưa được bật',503);
 const {PAYOS_CLIENT_ID:client,PAYOS_API_KEY:key,PAYOS_CHECKSUM_KEY:checksum,PAYOS_RECEIVER_ACCOUNT:account,PAYOS_ADMIN_ORIGIN:origin}=process.env;
 if(!client||!key||!checksum||!/^\d{4,25}$/.test(account||'')||!origin)fail('Kênh payOS chưa được cấu hình đầy đủ',503);
 const receiverMode = process.env.PAYOS_RECEIVER_MODE || 'direct';
 const receiverName = normalizeName(process.env.PAYOS_RECEIVER_NAME);
 if (!['direct', 'vietqr_pro'].includes(receiverMode) || (receiverMode === 'vietqr_pro' && !receiverName)) {
  fail('Cấu hình người nhận payOS không hợp lệ', 503);
 }
 let url;try{url=new URL(origin);}catch{fail('Địa chỉ Admin không hợp lệ',503);}
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))fail('Địa chỉ Admin không hợp lệ',503);
 return {client,key,checksum,account,receiverMode,receiverName,origin:url.origin};
}
async function request(config,path,body){
 try{
  const response=await fetch(base+path,{method:body?'POST':'GET',headers:{'x-client-id':config.client,'x-api-key':config.key,'Content-Type':'application/json'},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(3500)});
  const data=await response.json();
  if(response.ok&&data.code==='00'&&data.data)return data.data;
 }catch{}
 fail('Không thể kiểm tra kênh thanh toán payOS. Vui lòng thử lại.',502);
}
async function describe(row){
 if(!row)return null;
 const {status,order_code,amount,expires_at}=row;
 return {status,order_code,amount,expires_at,...(status==='pending'&&new Date(expires_at)>new Date()?{qr_image:await require('qrcode').toDataURL(row.qr_payload)}:{})};
}
async function start(req,invoice,transaction){
 const settings=config(),existing=await latest(invoice.id,transaction);
 if(isOpen(existing))return describe(existing);
 const amount=amountDue(invoice);
 if(!Number.isSafeInteger(amount)||amount<=0)fail('Số tiền chuyển khoản phải là số nguyên VNĐ lớn hơn 0');
 const orderCode=randomInt(1000000,10000000);
 const description='DC'+orderCode;
 const expiredAt=Math.floor(Date.now()/1000)+300;
 const returnUrl=settings.origin+'/cashier/invoices',cancelUrl=returnUrl;
 const signature=createHmac('sha256',settings.checksum).update('amount='+amount+'&cancelUrl='+cancelUrl+'&description='+description+'&orderCode='+orderCode+'&returnUrl='+returnUrl).digest('hex');
 const data=await request(settings,'',{amount,orderCode,description,expiredAt,returnUrl,cancelUrl,signature});
 const receiverAccount = String(data.accountNumber ?? '');
 const matchesReceiver = settings.receiverMode === 'vietqr_pro'
  ? /^[a-z0-9]{4,25}$/i.test(receiverAccount) && normalizeName(data.accountName) === settings.receiverName
  : receiverAccount === settings.account;
 if(String(data.bin)!=='970422'||!matchesReceiver)fail('Kênh payOS trả về tài khoản thụ hưởng khác cấu hình',409);
 if(Number(data.orderCode)!==orderCode||Number(data.amount)!==amount||data.currency!=='VND'||data.description!==description||!/^\w{1,64}$/.test(data.paymentLinkId||'')||typeof data.qrCode!=='string'||!data.qrCode||data.qrCode.length>2000)fail('Dữ liệu QR từ payOS không hợp lệ',502);
 await write('INSERT INTO payos_invoice_links(invoice_id,order_code,link_id,amount,cashier_id,qr_payload,expires_at) VALUES (?,?,?,?,?,?,?)',[invoice.id,orderCode,data.paymentLinkId,amount,req.user.id,data.qrCode,new Date(expiredAt*1000)],transaction);
 return describe(await latest(invoice.id,transaction));
}
async function state(id){
 config();
 if(!await Invoice.findByPk(id,{attributes:['id']}))fail('Không tìm thấy hóa đơn',404);
 return describe(await latest(id));
}
async function check(req,id,transaction){
 const settings=config();
 const invoice=await Invoice.findByPk(id,{transaction,lock:transaction.LOCK.UPDATE});
 if(!invoice)fail('Không tìm thấy hóa đơn',404);
 const row=await latest(id,transaction);
 if(!isOpen(row)||Date.now()-new Date(row.checked_at||0).valueOf()<4000)return describe(row);
 const data=await request(settings,'/'+encodeURIComponent(row.link_id));
 if(data.id!==row.link_id||String(data.orderCode)!==String(row.order_code)||Number(data.amount)!==Number(row.amount)||!Number.isSafeInteger(Number(data.amountPaid))||Number(data.amountPaid)<0)fail('Giao dịch payOS không khớp yêu cầu đã lưu',502);
 const paid=Number(data.amountPaid);
 let status='pending';
 if(data.status==='PAID'){
  if(paid===Number(row.amount)&&Number(data.amountRemaining)===0&&amountDue(invoice)===paid&&['unpaid','partial'].includes(invoice.payment_status)){
   await billing.recordBankTransfer(req,invoice,{amount:paid,cashierId:row.cashier_id},transaction);
   status='paid';
  }else status='review';
 }else if(paid>0)status='review';
 else if(['CANCELLED','EXPIRED'].includes(data.status))status=data.status.toLowerCase();
 else if(data.status!=='PENDING')status='review';
 await write('UPDATE payos_invoice_links SET status = ?,checked_at = UTC_TIMESTAMP(3) WHERE id = ?',[status,row.id],transaction);
 return describe({...row,status});
}
async function blockIfOpen(invoice,transaction){
 if(enabled()&&isOpen(await latest(invoice.id,transaction)))fail('Hóa đơn đang chờ chuyển khoản payOS hoặc cần đối soát',409);
}
module.exports={enabled,start,state,check,blockIfOpen};
