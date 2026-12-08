'use strict';
const fail = (message) => { const e = new Error(message); e.status = 400; throw e; };
const number = (v, min, max = Number.MAX_SAFE_INTEGER) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max;
const id = v => number(v, 1) && Number.isSafeInteger(Number(v));
module.exports = (req, res, next) => {
 try {
  for (const key of ['page','limit','dentist_id','patient_id','year','month']) {
   if (req.query[key] !== undefined && (!id(req.query[key]) || (key === 'limit' && Number(req.query[key]) > 1000) || (key === 'month' && Number(req.query[key]) > 12))) fail('Tham số ' + key + ' không hợp lệ');
  }
  if (!['POST','PUT','PATCH'].includes(req.method)) return next();
  if(req.body!==undefined&&(req.body===null||Array.isArray(req.body)||typeof req.body!=='object'))fail('Nội dung yêu cầu phải là đối tượng JSON');
  const b = req.body || {};
  if(b.email!==undefined&&typeof b.email==='string')b.email=b.email.trim().toLowerCase();
  if(/^\/users(?:\/\d+)?$/.test(req.path)){
   if((req.method==='POST'||b.full_name!==undefined)&&(typeof b.full_name!=='string'||!b.full_name.trim()||b.full_name.length>150))fail('Họ tên không hợp lệ');
   if(req.method==='POST'&&(typeof b.email!=='string'||!/^\S+@\S+\.\S+$/.test(b.email)||b.email.length>191))fail('Email không hợp lệ');
   if(b.phone&& (typeof b.phone!=='string'||!/^\+?[0-9 .()-]{8,20}$/.test(b.phone)))fail('Số điện thoại không hợp lệ');
   if(req.method==='POST'&&b.employee_code==='')delete b.employee_code;
   if(b.employee_code!==undefined&&(typeof b.employee_code!=='string'||!b.employee_code.trim()||b.employee_code.length>50))fail('Mã nhân viên không hợp lệ');

   if(b.experience_years!==undefined&&(!number(b.experience_years,0,100)||!Number.isInteger(Number(b.experience_years))))fail('Số năm kinh nghiệm không hợp lệ');
   if(b.consultation_fee!==undefined&&b.consultation_fee!==''&&b.consultation_fee!==null&&!number(b.consultation_fee,0,99999999.99))fail('Phí khám không hợp lệ');
  }
  for (const k of ['date_of_birth','follow_up_date','appointment_id','specialization_id','nurse_id','medical_record_id','gender','blood_type','hire_date','consultation_fee','expiry_date']) if (b[k] === '') b[k] = null;
  for (const k of ['patient_id','dentist_id','appointment_id','specialization_id','nurse_id','medical_record_id']) if(b[k] != null && !id(b[k])) fail(k + ' không hợp lệ');
  for (const k of ['date_of_birth','follow_up_date','visit_date','appointment_date','work_date','expiry_date','hire_date']) if(b[k] != null && (!/^\d{4}-\d{2}-\d{2}$/.test(b[k]) || !Number.isFinite(Date.parse(b[k])) || new Date(b[k]).toISOString().slice(0,10) !== b[k])) fail(k + ' không hợp lệ');
  if (/^\/patients(?:\/\d+)?$/.test(req.path)) {
   if ((req.method === 'POST' || b.full_name !== undefined) && (typeof b.full_name !== 'string' || !b.full_name.trim())) fail('Họ tên là bắt buộc');
   if ((req.method === 'POST' || b.phone !== undefined) && (typeof b.phone !== 'string' || !/^\+?[0-9 .()-]{8,20}$/.test(b.phone))) fail('Số điện thoại không hợp lệ');
  }
  if (/^\/services(?:\/\d+)?$/.test(req.path)) {
   if (b.warranty_months === '') b.warranty_months = 0;
   if ((req.method === 'POST' || b.name !== undefined) && (typeof b.name !== 'string' || !b.name.trim())) fail('Tên dịch vụ là bắt buộc');
   if ((req.method === 'POST' || b.price !== undefined) && !number(b.price,0)) fail('Giá dịch vụ không hợp lệ');
   if (b.warranty_months != null && (!number(b.warranty_months,0) || !Number.isInteger(Number(b.warranty_months)))) fail('Bảo hành không hợp lệ');
  }
  if (/^\/medicines(?:\/\d+)?$/.test(req.path)) {
   for(const field of ['name','unit']) if((req.method==='POST'||b[field]!==undefined)&&(typeof b[field]!=='string'||!b[field].trim())) fail(field==='name'?'Tên thuốc là bắt buộc':'Đơn vị thuốc là bắt buộc');
   if((req.method==='POST'||b.price_per_unit!==undefined)&&!number(b.price_per_unit,0,99999999.99))fail('Giá thuốc không hợp lệ');
   for(const field of ['stock_quantity','min_stock_level'])if(b[field]!==undefined&&(!number(b[field],0,2147483647)||!Number.isInteger(Number(b[field]))))fail('Số lượng thuốc phải là số nguyên không âm');
  }
  if (/^\/specializations(?:\/\d+)?$/.test(req.path) && (req.method==='POST'||b.name!==undefined) && (typeof b.name!=='string'||!b.name.trim()))fail('Tên chuyên khoa là bắt buộc');
  if(/^\/services(?:\/\d+)?$/.test(req.path)&&b.duration_minutes!==undefined&&!id(b.duration_minutes))fail('Thời gian dịch vụ không hợp lệ');
  for(const field of ['is_active','is_available','is_available_online'])if(b[field]!==undefined&&typeof b[field]!=='boolean')fail(field+' phải là boolean');
  if(req.path === '/appointments') {
   if(!id(b.patient_id)||!id(b.dentist_id)||!b.appointment_date||!/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(b.start_time)) fail('Thiếu hoặc sai thông tin lịch hẹn');
   if(b.start_time.length === 5) b.start_time += ':00';
   if(b.type && !['walk_in','online','phone'].includes(b.type)) fail('Loại lịch hẹn không hợp lệ');
  }
  if(/^\/appointments\/[^/]+\/status$/.test(req.path) && !['pending','confirmed','checked_in','accepted','in_progress','completed','cancelled','no_show'].includes(b.status)) fail('Trạng thái không hợp lệ');
  if(/^\/medical-records(?:\/\d+)?$/.test(req.path)) {
   if(b.amendment_reason!==undefined&&(typeof b.amendment_reason!=='string'||!b.amendment_reason.trim()||b.amendment_reason.length>500))fail('Lý do điều chỉnh phải từ 1 đến 500 ký tự');
   for(const field of ['chief_complaint','examination_notes','diagnosis','treatment_plan','notes']) if(b[field]!=null&&(typeof b[field]!=='string'||b[field].length>10000))fail('Nội dung bệnh án không hợp lệ');
   if(b.dental_chart!=null&&(typeof b.dental_chart!=='object'||JSON.stringify(b.dental_chart).length>10000))fail('Sơ đồ răng không hợp lệ');
   if(b.dental_chart?.tooth_findings!==undefined){
    const entries=b.dental_chart.tooth_findings;
    if(!Array.isArray(entries)||entries.length>52||entries.some(row=>!row||typeof row.tooth!=='string'||! /^(?:[1-4][1-8]|[5-8][1-5])$/.test(row.tooth)||typeof row.finding!=='string'||!row.finding.trim()||row.finding.length>500)||new Set(entries.map(row=>row.tooth)).size!==entries.length)fail('Vị trí hoặc tình trạng răng không hợp lệ');
   }
   if(b.complete_visit!==undefined&&typeof b.complete_visit!=='boolean')fail('Xác nhận hoàn thành khám không hợp lệ');
   if(b.complete_visit===true&&b.status!=='completed')fail('Cần hoàn thiện bệnh án để xác nhận hoàn thành khám');
   if(b.status!==undefined&&!['draft','completed'].includes(b.status))fail('Trạng thái bệnh án không hợp lệ');
   if(req.method === 'POST' && !id(b.patient_id)) fail('Bệnh nhân là bắt buộc');
   for(const key of ['treatments','prescriptions']) {
    if(b[key] !== undefined && !Array.isArray(b[key])) fail(key + ' phải là danh sách');
    for(const item of b[key] || []) {
     if(!item || !id(item[key === 'treatments' ? 'service_id' : 'medicine_id']) || !id(item.quantity ?? 1)) fail('Chi tiết điều trị không hợp lệ');
     if(key === 'prescriptions' && (!id(item.duration_days)||typeof item.dosage!=='string'||!item.dosage.trim())) fail('Đơn thuốc không hợp lệ');
     if(key === 'treatments' && ((item.unit_price != null && !number(item.unit_price,0)) || !number(item.discount_percent ?? 0,0,100))) fail('Giá điều trị không hợp lệ');
    }
   }
  }
  if(req.path === '/invoices' && req.method === 'POST' && !b.medical_record_id && !b.appointment_id) {
   if(!id(b.patient_id)||!Array.isArray(b.items)||!b.items.length) fail('Hóa đơn phải có bệnh nhân và chi tiết');
   let subtotal = 0;
   for(const item of b.items) {
    if(!item || !id(item.quantity)||!number(item.unit_price,0,9999999999)||!number(item.discount_percent ?? 0,0,100)) fail('Chi tiết hóa đơn không hợp lệ');
    subtotal += Math.round(Number(item.unit_price)*Number(item.quantity)*(1-Number(item.discount_percent ?? 0)/100)*100)/100;
   }
   if(!number(b.discount_amount ?? 0,0,subtotal)) fail('Giảm giá vượt quá tổng hóa đơn');
  }
  if(/^\/invoices\/[^/]+\/payment$/.test(req.path) && (!number(b.paid_amount,0.01,9999999999)||!['cash','bank_transfer','qr_code','card'].includes(b.payment_method))) fail('Số tiền hoặc phương thức thanh toán không hợp lệ');
  if(['/auth/reset-password','/auth/change-password'].includes(req.path)) {
   if(typeof b.new_password !== 'string'||b.new_password.length<6) fail('Mật khẩu phải có ít nhất 6 ký tự');
   if(req.path.endsWith('reset-password') && (typeof b.email !== 'string'||typeof b.otp !== 'string'||!/^\d{6}$/.test(b.otp))) fail('Email hoặc OTP không hợp lệ');
   if(req.path.endsWith('change-password') && !b.current_password) fail('Mật khẩu hiện tại là bắt buộc');
  }
  if(/^\/schedules(?:\/\d+)?$/.test(req.path)) {
   if(b.slot_duration_minutes != null && !id(b.slot_duration_minutes)) fail('Thời lượng khám không hợp lệ');
   if(b.start_time && b.end_time && b.start_time >= b.end_time) fail('Giờ kết thúc phải sau giờ bắt đầu');
  }
  next();
 } catch(e) { res.status(e.status || 400).json({success:false,message:e.message}); }
};
