import './record-editor.css'
import DateInput from '../DateInput'
import useAuthStore from '../stores/authStore'
import { hasPermission } from '../lib/permissions'
import { useState } from 'react'
import { CircleCheck, Plus, Save, Trash2 } from 'lucide-react'
import api from '../lib/api'
import { Modal, State } from './PortalUi'
import { useResource, useAction, money } from './portal-shared'

export default function RecordEditor({seed,onClose}){
 const lookup=useResource(seed.id?'/medical-records/'+seed.id:'/medical-records?appointment_id='+seed.appointment.id+'&limit=1')
 const found=seed.id?lookup.data?.data:lookup.data?.data?.[0]
 const detail=useResource(!seed.id&&found?'/medical-records/'+found.id:null)
 const data=seed.id?found:detail.data?.data
 if(lookup.isPending||(!seed.id&&found&&detail.isPending))return <Modal title="Hồ sơ bệnh án" onClose={onClose}><div className="portal-state">Đang tải bệnh án…</div></Modal>
 if(lookup.isError||detail.isError)return <Modal title="Hồ sơ bệnh án" onClose={onClose}><State query={lookup.isError?lookup:detail}/></Modal>
 return <Editor key={data?.id||'new'} record={data} appointment={data?.appointment||seed.appointment} onClose={onClose}/>
}
function Editor({record,appointment,onClose}){
 const user=useAuthStore(s=>s.user),canSave=hasPermission(user,record?'medical_records.update':'medical_records.create'),canTreat=hasPermission(user,'treatments.update'),canPrescribe=hasPermission(user,'prescriptions.update')
 const closed=appointment?.status==='completed'||(!appointment&&record?.status==='completed')
 const treatingDoctor=Number(user?.id)===Number(record?.dentist_id)
 const [amending,setAmending]=useState(false),[amendmentReason,setAmendmentReason]=useState('')
 const canAmend=closed&&canSave&&treatingDoctor
 const patientId=record?.patient_id||appointment?.patient_id
 const patient=useResource(patientId&&hasPermission(user,'patients.view')&&hasPermission(user,'medical_records.view')?'/patients/'+patientId:null)
 const history=patient.data?.data
 const [findings,setFindings]=useState(Array.isArray(record?.dental_chart?.tooth_findings)?record.dental_chart.tooth_findings:[])
 const [chartChanged,setChartChanged]=useState(false)
 const services=useResource('/services'),medicines=useResource(hasPermission(user,'medicines.view')?'/medicines':null)
 const [form,setForm]=useState({chief_complaint:record?.chief_complaint||appointment?.reason||'',examination_notes:record?.examination_notes||'',diagnosis:record?.diagnosis||'',treatment_plan:record?.treatment_plan||'',notes:record?.notes||'',follow_up_date:record?.follow_up_date||'',status:record?.status||'draft'})
 const [treatments,setTreatments]=useState(record?.treatments?.map(t=>({...t}))||[])
 const [prescriptions,setPrescriptions]=useState(record?.prescriptions?.map(p=>({...p,dose:p.dosage.split(' × ')[0],frequency:p.dosage.includes(' × ')?p.dosage.split(' × ')[1].replace(' lần/ngày',''):''}))||[])
 const [savedId,setSavedId]=useState(record?.id)
 const [confirmComplete,setConfirmComplete]=useState(false)
 const action=useAction(async({complete=false}={})=>{
  const body={...form,...(complete?{status:'completed',complete_visit:true}:{}),patient_id:patientId,appointment_id:record?.appointment_id||appointment?.id,
   ...(amending?{amendment_reason:amendmentReason.trim()}:{}),
   ...(chartChanged?{dental_chart:{...record?.dental_chart,tooth_findings:findings}}:{}),treatments: treatments.map(t=>({...t,quantity:Number(t.quantity)})),prescriptions:prescriptions.map(p=>({...p,dosage:p.frequency?p.dose+' × '+p.frequency+' lần/ngày':p.dose,quantity:Number(p.quantity),duration_days:Number(p.duration_days)}))}
  if(!canTreat||(amending&&JSON.stringify(treatments)===JSON.stringify(record.treatments||[])))delete body.treatments
  if(!canPrescribe||(amending&&prescriptions.length===(record.prescriptions||[]).length&&prescriptions.every((row,index)=>{
   const {dose,frequency,...original}=row
   return JSON.stringify({...original,dosage:frequency?dose+' × '+frequency+' lần/ngày':dose})===JSON.stringify(record.prescriptions[index])
  })))delete body.prescriptions
  if(savedId)return api.put('/medical-records/'+savedId,body)
  const r=await api.post('/medical-records',body)
  // The API saves status and clinical details in one transaction.
  return r
 },'Đã lưu bệnh án và đơn thuốc')
 const update=(setter,rows,index,key,value)=>setter(rows.map((r,i)=>i===index?{...r,[key]:value}:r))
 const disabled=action.isPending||!canSave||(closed&&!amending)
 const saveBlocked=disabled||(amending&&!amendmentReason.trim())
 const saveDisabled=saveBlocked||services.isError||services.isPending||(canPrescribe&&(medicines.isError||medicines.isLoading))
 const canComplete=canSave&&hasPermission(user,'appointments.update')&&appointment?.status==='in_progress'
 const chartEditable=!Array.isArray(record?.dental_chart)
 const completedAt=appointment?.timeline?.find(step=>step.event==='complete')?.at
 return <Modal title={record?'Bệnh án '+record.record_code:'Tạo bệnh án từ lịch '+appointment.appointment_code} onClose={onClose}><p className="portal-muted">{record?.patient?.full_name||appointment.patient?.full_name} · Liên kết lịch khám #{record?.appointment_id||appointment?.id}</p>{completedAt&&<p className="portal-muted">Kết thúc khám lúc {new Date(completedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</p>}{history&&<details><summary>Tiền sử, dị ứng và bệnh án trước</summary><dl className="portal-details"><dt>Tiền sử / lưu ý sức khỏe</dt><dd>{history.medical_notes||'Chưa ghi nhận'}</dd><dt>Dị ứng</dt><dd>{history.allergies||'Chưa ghi nhận'}</dd></dl>{history.medicalRecords?.filter(item=>item.id!==record?.id).map(item=><p key={item.id}>{item.visit_date} · {item.record_code} · {item.diagnosis||'Chưa có chẩn đoán'}</p>)}</details>}{closed&&<div className="portal-actions"><p>Bệnh án đã hoàn tất.</p>{canAmend&&!amending&&<button type="button" className="btn btn-secondary" onClick={()=>setAmending(true)}>Điều chỉnh bệnh án</button>}</div>}<form onSubmit={e=>{e.preventDefault();action.mutate({complete:e.nativeEvent.submitter?.value==='complete'},{onSuccess:r=>{setSavedId(r.data.data.id);onClose()}})}}>
 {amending&&<label className="portal-field">Lý do điều chỉnh<textarea className="form-control" required maxLength={500} value={amendmentReason} onChange={e=>setAmendmentReason(e.target.value)}/></label>}
 <fieldset disabled={disabled} className="rbac-clinical-fields"><div className="portal-form-grid">{[['chief_complaint','Triệu chứng / lý do khám'],['examination_notes','Kết quả khám / kết luận'],['diagnosis','Chẩn đoán'],['treatment_plan','Phương án điều trị'],['notes','Ghi chú của bác sĩ']].map(([k,label])=><label className="portal-field" key={k}>{label}<textarea className="form-control" rows={3} value={form[k]} placeholder={{examination_notes:'Mô tả tình trạng răng miệng và kết quả khám',treatment_plan:'Ghi phương pháp điều trị và hướng dẫn chăm sóc sau điều trị'}[k]} required={k==='diagnosis'&&form.status==='completed'} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}<div><label className="portal-field">Ngày tái khám<DateInput className="form-control" type="date" value={form.follow_up_date} onChange={e=>setForm({...form,follow_up_date:e.target.value})}/><small className="portal-muted">Ngày này hiển thị trong hồ sơ khám của bệnh nhân.</small></label><label className="portal-field">Trạng thái hồ sơ<select className="form-control" disabled={closed} value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="draft">Bản nháp</option><option value="completed">Hoàn thiện bệnh án</option></select></label></div></div>
 <section className="portal-editor-section"><div className="portal-actions"><h3>Sơ đồ răng FDI</h3>{chartEditable&&<button type="button" className="btn btn-secondary" onClick={()=>{setChartChanged(true);setFindings([...findings,{tooth:'',finding:''}])}}>Ghi nhận vị trí răng</button>}</div>{!chartEditable&&<pre>{JSON.stringify(record.dental_chart,null,2)}</pre>}{findings.map((row,index)=><div className="portal-editor-row" key={index}><label>Răng FDI<input className="form-control" required inputMode="numeric" pattern="[1-4][1-8]|[5-8][1-5]" maxLength={2} value={row.tooth} onChange={e=>{setChartChanged(true);update(setFindings,findings,index,'tooth',e.target.value)}}/></label><label>Tình trạng răng<input className="form-control" required maxLength={500} value={row.finding} onChange={e=>{setChartChanged(true);update(setFindings,findings,index,'finding',e.target.value)}}/></label><button type="button" className="btn btn-ghost" onClick={()=>{setChartChanged(true);setFindings(findings.filter((_,i)=>i!==index))}}>Bỏ vị trí</button></div>)}</section>
 </fieldset><fieldset disabled={!canTreat||disabled} className="rbac-clinical-fields"><section className="portal-editor-section"><div className="portal-actions"><h3>Dịch vụ đã thực hiện</h3><button type="button" className="btn btn-secondary" onClick={()=>setTreatments([...treatments,{service_id:'',quantity:1,status:'completed'}])}><Plus size={16}/>Thêm dịch vụ</button></div><State query={services}>{treatments.map((t,index)=><div className="portal-editor-row" key={index}><label>Dịch vụ<select className="form-control" required value={t.service_id} onChange={e=>{const service=services.data.data.find(s=>s.id===Number(e.target.value));setTreatments(treatments.map((row,i)=>i===index?{...row,service_id:service?.id||'',unit_price:service?.price}:row))}}><option value="">Chọn dịch vụ</option>{services.data?.data.map(s=><option key={s.id} value={s.id}>{s.name} · {money(s.price)}</option>)}</select></label><label>Số lượng<input className="form-control" type="number" min="1" step="1" required value={t.quantity} onChange={e=>update(setTreatments,treatments,index,'quantity',e.target.value)}/></label><label>Răng / vị trí<input className="form-control" value={t.tooth_number||''} onChange={e=>update(setTreatments,treatments,index,'tooth_number',e.target.value)}/></label><button className="btn btn-ghost" type="button" aria-label={'Bỏ dịch vụ '+(index+1)} onClick={()=>setTreatments(treatments.filter((_,i)=>i!==index))}><Trash2 size={18}/></button></div>)}</State></section></fieldset>
 <fieldset disabled={!canPrescribe||disabled} className="rbac-clinical-fields"><section className="portal-editor-section"><div className="portal-actions"><h3>Đơn thuốc</h3><button className="btn btn-secondary" type="button" onClick={()=>setPrescriptions([...prescriptions,{medicine_id:'',dose:'',frequency:1,duration_days:1,quantity:1,instructions:'',notes:''}])}><Plus size={16}/>Thêm thuốc</button></div><State query={medicines}>{prescriptions.map((p,index)=><div className="portal-prescription" key={index}><div className="portal-form-grid"><label className="portal-field">Thuốc<select className="form-control" required value={p.medicine_id} onChange={e=>update(setPrescriptions,prescriptions,index,'medicine_id',e.target.value)}><option value="">Chọn thuốc</option>{medicines.data?.data.map(m=><option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}</select></label>{[['dose','Liều mỗi lần','text'],['frequency','Số lần/ngày','number'],['duration_days','Số ngày','number'],['quantity','Số lượng cấp','number'],['instructions','Hướng dẫn sử dụng','text'],['notes','Ghi chú','text']].map(([k,label,type])=><label className="portal-field" key={k}>{label}<input className="form-control" type={type} min={type==='number'?1:undefined} step={type==='number'?1:undefined} required={!['instructions','notes'].includes(k)} value={p[k]||''} onChange={e=>update(setPrescriptions,prescriptions,index,k,e.target.value)}/></label>)}</div><button type="button" className="btn btn-secondary" onClick={()=>setPrescriptions(prescriptions.filter((_,i)=>i!==index))}><Trash2 size={16}/>Bỏ thuốc</button></div>)}</State>{prescriptions.length===0&&<p className="portal-muted">Chưa kê thuốc cho lần khám này.</p>}</section></fieldset>
 <footer className="record-editor-footer">
  {confirmComplete&&canComplete ? <>
   <div className="record-editor-confirm" role="status">
    <span className="record-editor-confirm-icon"><CircleCheck size={20} aria-hidden="true"/></span>
    <div><strong>Hoàn thành lượt khám?</strong><p>Hồ sơ sẽ chuyển sang Thu ngân để lập hóa đơn.</p></div>
   </div>
   <div className="record-editor-actions">
    <button type="button" className="btn btn-secondary" disabled={action.isPending} onClick={()=>setConfirmComplete(false)}>Tiếp tục chỉnh sửa</button>
    <button type="submit" value="complete" className="btn btn-primary" disabled={saveDisabled}>Xác nhận hoàn thành khám</button>
   </div>
  </> : <>
   {canComplete&&<p className="record-editor-hint">Bạn có thể lưu bệnh án để chỉnh sửa tiếp hoặc hoàn thành lượt khám.</p>}
   <div className="record-editor-actions">
    <button type="button" className="btn btn-secondary" disabled={action.isPending} onClick={onClose}>Đóng</button>
    {(!disabled||action.isPending)&&<button type="submit" className={'btn '+(canComplete?'btn-secondary':'btn-primary')} disabled={saveDisabled}><Save size={16} aria-hidden="true"/> {action.isPending?'Đang lưu…':amending?'Lưu điều chỉnh':'Lưu bệnh án'}</button>}
    {canComplete&&<button type="button" className="btn btn-primary" disabled={saveDisabled} onClick={()=>setConfirmComplete(true)}><CircleCheck size={17} aria-hidden="true"/> Lưu và hoàn thành khám</button>}
   </div>
  </>}
 </footer>
 </form></Modal>
}
