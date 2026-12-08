import { ClipboardList, Plus } from 'lucide-react'
import { useState } from 'react'
import DateInput from '../DateInput'
import api from '../lib/api'
import { State, Pager } from '../portals/PortalUi'
import { useResource, useAction, money } from '../portals/portal-shared'

const labels={planned:'Đã lên kế hoạch',in_progress:'Đang điều trị',completed:'Hoàn thành liệu trình',cancelled:'Đã hủy'}

export default function TreatmentPlans({RecordSelect,canCreate,canUpdate}){
 const [page,setPage]=useState(1),[status,setStatus]=useState(''),[selected,setSelected]=useState(null)
 const q=useResource('/treatment-plans?'+new URLSearchParams({page,status,limit:10}))
 const detail=useResource(selected?'/treatment-plans/'+selected:null)
 const create=useAction(data=>api.post('/treatment-plans',data),'Đã tạo liệu trình')
 const update=useAction(data=>api.patch('/treatment-plans/'+selected,data),'Đã lưu trạng thái liệu trình')
 const add=useAction(data=>api.post('/treatment-plans/'+selected+'/sessions',data),'Đã liên kết buổi điều trị')
 const plan=detail.data?.data
 return <section className="sys-panel follow-up-plans"><h2><ClipboardList size={19} aria-hidden="true"/> Liệu trình điều trị</h2><label>Trạng thái<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Tất cả</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {canCreate&&<details><summary><Plus size={16} aria-hidden="true"/> Tạo liệu trình</summary><form onSubmit={e=>{e.preventDefault();create.mutate(Object.fromEntries(new FormData(e.currentTarget)),{onSuccess:r=>setSelected(r.data.data.id)})}}>
 <label>Bệnh án nguồn<RecordSelect name="source_record_id"/></label>
 <label>Chẩn đoán<textarea required name="diagnosis" maxLength={4000}/></label><label>Mục tiêu<textarea required name="goal" maxLength={4000}/></label><label>Phương pháp điều trị<textarea required name="method" maxLength={4000}/></label>
 <label>Bắt đầu<DateInput required name="start_date"/></label><label>Kết thúc dự kiến<DateInput name="expected_end_date"/></label>
 <label>Số buổi dự kiến<input type="number" required name="planned_sessions" min="1" max="1000"/></label><button disabled={create.isPending}>Lưu liệu trình</button></form></details>}
 <State query={q}>{q.data?.data?.length?q.data.data.map(row=><article className="sys-panel" key={row.id}><h3>{row.patient_name}</h3><p>{labels[row.status]} · {row.done_sessions}/{row.planned_sessions} buổi</p><button onClick={()=>setSelected(row.id)}>Xem liệu trình</button></article>):<p className="follow-up-plan-empty">Chưa có liệu trình phù hợp.</p>}</State>
 <Pager meta={q.data?.meta} page={page} setPage={setPage}/>
 {plan&&<section className="sys-panel"><h3>{plan.patient_name} · {labels[plan.status]}</h3><p>Mã {plan.code} · Bác sĩ {plan.dentist_name}</p><p>{plan.diagnosis}</p><p>Mục tiêu {plan.goal}</p><p>Phương pháp {plan.method}</p><p>{plan.start_date}{plan.expected_end_date&&' đến '+plan.expected_end_date}</p>
 <progress aria-label="Tiến độ liệu trình" value={Math.min(plan.done_sessions,plan.planned_sessions)} max={plan.planned_sessions}/><p>{plan.done_sessions}/{plan.planned_sessions} buổi · {money(plan.total_cost)}</p>
 <ol>{plan.sessions.map(row=><li key={row.id}>{row.visit_date} · {row.content} · {money(row.cost)}</li>)}</ol>{plan.next_follow_up&&<p>Tái khám tiếp theo {plan.next_follow_up.due_from}</p>}
 {canUpdate&&['planned','in_progress'].includes(plan.status)&&<><form onSubmit={e=>{e.preventDefault();add.mutate(Object.fromEntries(new FormData(e.currentTarget)))}}><label>Buổi khám đã hoàn tất<RecordSelect name="medical_record_id" patientId={plan.patient_id}/></label><label>Nội dung buổi điều trị<textarea name="content" maxLength={4000} required/></label><button disabled={add.isPending}>Thêm buổi điều trị</button></form>
 <div className="sys-actions">{plan.status==='in_progress'&&<button disabled={update.isPending} onClick={()=>update.mutate({status:'completed'})}>Xác nhận hoàn thành liệu trình</button>}<button disabled={update.isPending} onClick={()=>update.mutate({status:'cancelled'})}>Hủy liệu trình</button></div></>}
 </section>}</section>
}
