'use strict';
const { TreatmentDetail, Prescription, Service, Medicine } = require('../models');
const fail = message => { const e = new Error(message); e.status=400; throw e; };
async function replaceDetails(record, body, transaction) {
 for(const key of ['treatments','prescriptions']) {
  if(body[key]===undefined) continue;
  if(!Array.isArray(body[key]) || body[key].length>100) fail('Danh sách chi tiết không hợp lệ');
  const rows=[];
  for(const item of body[key]){
   if(!Number.isInteger(Number(item.quantity)) || Number(item.quantity)<1) fail('Số lượng phải là số nguyên dương');
   if(key==='treatments'){
    const service=await Service.findByPk(item.service_id,{transaction});
    if(!service?.is_active) fail('Dịch vụ không còn khả dụng');
    const price=Number(item.unit_price??service.price),discount=Number(item.discount_percent??0);
    if(!Number.isFinite(price)||price<0||!Number.isFinite(discount)||discount<0||discount>100) fail('Giá điều trị không hợp lệ');
    if(item.status && !['planned','in_progress','completed'].includes(item.status)) fail('Trạng thái điều trị không hợp lệ');
    rows.push({medical_record_id:record.id,service_id:service.id,quantity:Number(item.quantity),unit_price:price,discount_percent:discount,total_price:Math.round(price*Number(item.quantity)*(1-discount/100)*100)/100,tooth_number:item.tooth_number,notes:item.notes,status:item.status||'completed'});
   } else {
    const medicine=await Medicine.findByPk(item.medicine_id,{transaction});
    if(!medicine?.is_active) fail('Thuốc không còn khả dụng');
    if(typeof item.dosage!=='string'||!item.dosage.trim()||item.dosage.length>100||!Number.isInteger(Number(item.duration_days))||Number(item.duration_days)<1) fail('Liều dùng hoặc số ngày không hợp lệ');
    rows.push({medical_record_id:record.id,medicine_id:medicine.id,quantity:Number(item.quantity),dosage:item.dosage,duration_days:Number(item.duration_days),instructions:item.instructions,notes:item.notes});
   }
  }
  const Model=key==='treatments'?TreatmentDetail:Prescription;
  await Model.destroy({where:{medical_record_id:record.id},transaction});
  await Model.bulkCreate(rows,{transaction,validate:true});
 }
}
module.exports={replaceDetails};
