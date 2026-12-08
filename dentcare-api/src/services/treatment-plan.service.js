'use strict';
const {randomUUID}=require('node:crypto');
const {QueryTypes}=require('sequelize');
const {sequelize,Patient,MedicalRecord,Appointment,TreatmentDetail}=require('../models');
const v=require('./system.service');

const enabled=()=>process.env.DENTCARE_PHASE4_CARE==='true';
const select=(sql,args,transaction)=>sequelize.query(sql,{replacements:args,type:QueryTypes.SELECT,transaction});
const write=(sql,args,transaction)=>sequelize.query(sql,{replacements:args,transaction});
const cols="p.*, patient.full_name AS patient_name, dentist.full_name AS dentist_name";
const joins=" FROM treatment_plans p JOIN patients patient ON patient.id=p.patient_id JOIN users dentist ON dentist.id=p.dentist_id";

async function owner(req,transaction){
 if(req.rbac.staff){
  if(!req.userRoles.includes('dentist'))v.fail('Chỉ bác sĩ phụ trách được truy cập liệu trình',403);
  v.need(req,'follow_ups.view');v.need(req,'medical_records.view');
  return ['dentist_id',req.user.id];
 }
 const patient=await Patient.findOne({where:{user_id:req.user.id},transaction});
 return ['patient_id',patient?.id||-1];
}
async function list(req){
 const [column,userId]=await owner(req);
 const page=Number(req.query.page||1),limit=Number(req.query.limit||20),status=req.query.status;
 if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>50)v.fail('Phân trang không hợp lệ');
 if(status&&!['planned','in_progress','completed','cancelled'].includes(status))v.fail('Trạng thái không hợp lệ');
 const where=' WHERE p.'+column+' = ?'+(status?' AND p.status = ?':'');
 const args=[userId,...(status?[status]:[])];
 const [count]=await select('SELECT COUNT(*) AS total FROM treatment_plans p'+where,args);
 const rows=await select('SELECT '+cols+', (SELECT COUNT(*) FROM treatment_plan_sessions s WHERE s.plan_id=p.id) AS done_sessions'+joins+where+' ORDER BY p.id DESC LIMIT ? OFFSET ?',[...args,limit,(page-1)*limit]);
 return {rows,meta:{page,limit,total:Number(count.total),totalPages:Math.ceil(Number(count.total)/limit)}};
}
async function get(req,id,transaction,lock=false){
 const [column,userId]=await owner(req,transaction);
 const [plan]=await select('SELECT '+cols+joins+' WHERE p.id = ? AND p.'+column+' = ?'+(lock?' FOR UPDATE':''),[id,userId],transaction);
 if(!plan)v.fail('Không tìm thấy liệu trình',404);
 return plan;
}
async function detail(req,id){
 const plan=await get(req,id);
 const sessions=await select(`SELECT s.id,s.content,s.medical_record_id,r.visit_date,
 COALESCE((SELECT i.total_amount FROM invoices i WHERE i.medical_record_id=r.id ORDER BY i.id DESC LIMIT 1),s.service_cost) AS cost
 FROM treatment_plan_sessions s JOIN medical_records r ON r.id=s.medical_record_id WHERE s.plan_id = ? ORDER BY r.visit_date,s.id`,[id]);
 const [next]=await select(`SELECT f.id,f.due_from,f.due_until,f.status FROM follow_up_orders f
 JOIN treatment_plan_sessions s ON s.medical_record_id=f.medical_record_id WHERE s.plan_id = ? AND f.status IN ('open','booked') ORDER BY f.due_from,f.id LIMIT 1`,[id]);
 return {...plan,sessions,done_sessions:sessions.length,total_cost:sessions.reduce((sum,row)=>sum+Math.round(Number(row.cost)*100),0)/100,next_follow_up:next||null};
}
function requireDoctor(req,permission){
 if(!req.userRoles.includes('dentist'))v.fail('Chỉ bác sĩ phụ trách được cập nhật liệu trình',403);
 v.need(req,permission);
}
async function create(req,transaction){
 requireDoctor(req,'follow_ups.create');
 const source=req.body.source_record_id?await MedicalRecord.findByPk(v.id(req.body.source_record_id),{transaction}):null;
 if(req.body.source_record_id&&(!source||source.dentist_id!==req.user.id||source.status!=='completed'))v.fail('Bệnh án nguồn ngoài phạm vi phụ trách',403);
 const patientId=v.id(source?.patient_id||req.body.patient_id), sessions=v.id(req.body.planned_sessions);
 if(sessions>1000)v.fail('Số buổi dự kiến không hợp lệ');
 const [key,doctorId]=await owner(req,transaction);
 if(key!=='dentist_id'||!await MedicalRecord.count({where:{patient_id:patientId,dentist_id:doctorId,status:'completed'},transaction}))v.fail('Bệnh nhân ngoài phạm vi hồ sơ phụ trách',403);
 const start=v.date(req.body.start_date), end=req.body.expected_end_date?v.date(req.body.expected_end_date):null;
 const data=['diagnosis','goal','method'].map(field=>v.text(req.body[field],4000));
 if(data.some(value=>!value)||end&&end<start)v.fail('Thiếu thông tin hoặc ngày liệu trình không hợp lệ');
 await require('../models').User.findByPk(doctorId,{transaction,lock:transaction.LOCK.UPDATE});
 const [duplicate]=await select("SELECT id,code FROM treatment_plans WHERE patient_id = ? AND dentist_id = ? AND diagnosis = ? AND goal = ? AND method = ? AND start_date = ? AND expected_end_date <=> ? AND planned_sessions = ? AND status IN ('planned','in_progress')",[patientId,doctorId,...data,start,end,sessions],transaction);
 if(duplicate)return duplicate;
 const code=randomUUID();
 await write('INSERT INTO treatment_plans(code,patient_id,dentist_id,diagnosis,goal,method,start_date,expected_end_date,planned_sessions) VALUES (?,?,?,?,?,?,?,?,?)',[code,patientId,doctorId,...data,start,end,sessions],transaction);
 const [plan]=await select('SELECT id,code FROM treatment_plans WHERE code = ?',[code],transaction);
 await v.audit(req,'treatment_plan.create','treatment_plan',plan.id,{},transaction);
 return plan;
}
async function addSession(req,id,transaction){
 requireDoctor(req,'follow_ups.update');
 const plan=await get(req,id,transaction,true);
 const {record,appointment}=await require('./post-visit.service').lockRecord(v.id(req.body.medical_record_id),transaction);
 if(record.patient_id!==plan.patient_id||record.dentist_id!==plan.dentist_id||record.status!=='completed'||appointment?.status!=='completed')v.fail('Bệnh án không thuộc liệu trình hoặc lượt khám chưa hoàn tất',409);
 const [existing]=await select('SELECT id,plan_id FROM treatment_plan_sessions WHERE medical_record_id = ?',[record.id],transaction);
 if(existing?.plan_id===plan.id)return existing;
 if(existing||!['planned','in_progress'].includes(plan.status))v.fail('Buổi khám đã được liên kết hoặc liệu trình đã đóng',409);
 const content=v.text(req.body.content,4000);if(!content)v.fail('Cần nội dung buổi điều trị');
 const total=await TreatmentDetail.sum('total_price',{where:{medical_record_id:record.id,status:'completed'},transaction});
 await write('INSERT INTO treatment_plan_sessions(plan_id,medical_record_id,content,service_cost) VALUES (?,?,?,?)',[id,record.id,content,total||0],transaction);
 if(plan.status==='planned')await write("UPDATE treatment_plans SET status='in_progress' WHERE id = ?",[id],transaction);
 await v.audit(req,'treatment_plan.session','treatment_plan',id,{medical_record_id:record.id},transaction);
 return {plan_id:id,medical_record_id:record.id};
}
async function update(req,id,transaction){
 requireDoctor(req,'follow_ups.update');
 const plan=await get(req,id,transaction,true), status=req.body.status;
 if(status===plan.status)return plan;
 const transitions={planned:['cancelled'],in_progress:['completed','cancelled']};
 if(!transitions[plan.status]?.includes(status))v.fail('Không thể chuyển trạng thái liệu trình',409);
 await write('UPDATE treatment_plans SET status = ? WHERE id = ?',[status,id],transaction);
 await v.audit(req,'treatment_plan.status','treatment_plan',id,{status},transaction);
 return {...plan,status};
}
module.exports={enabled,list,detail,create,addSession,update};
