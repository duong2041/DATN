import {useState} from 'react'
import {Link} from 'react-router-dom'
import {api,date,money,today} from './api'
import {useData} from './auth'
import {Title,State,Pager} from './components'

const labels={open:'Cần đặt lịch',booked:'Đã đặt lịch',completed:'Đã hoàn thành',cancelled:'Đã hủy chỉ định',planned:'Đã lên kế hoạch',in_progress:'Đang điều trị'}
function ChangeAppointment({order,onDone}){
 const [day,setDay]=useState(order.appointment.appointment_date),[time,setTime]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const slots=useData('/appointments/available-slots?'+new URLSearchParams({dentist_id:order.dentist_id,date:day}))
 async function submit(event){
  event.preventDefault();setBusy(true);setError('')
  try{await api('/appointments/'+order.appointment.id+'/reschedule',{method:'PUT',body:{appointment_date:day,start_time:time}});onDone()}
  catch(err){setError(err.message);slots.reload()}finally{setBusy(false)}
 }
 return <form onSubmit={submit}><label className="field">Ngày tái khám<input type="date" min={today()} required value={day} onChange={e=>{setDay(e.target.value);setTime('')}}/></label><label className="field">Giờ trống<select required value={time} onChange={e=>setTime(e.target.value)}><option value="">Chọn giờ</option>{slots.data?.data?.filter(x=>x.is_available).map(x=><option key={x.time_full} value={x.time_full}>{x.time}</option>)}</select></label>{error&&<p role="alert">{error}</p>}<button className="button secondary small" disabled={busy||!time}>Gửi đổi lịch</button></form>
}
function Plans(){
 const [page,setPage]=useState(1),[id,setId]=useState(null)
 const list=useData('/me/treatment-plans?page='+page+'&limit=10'),detail=useData(id?'/me/treatment-plans/'+id:null)
 const p=detail.data?.data
 return <section className="section compact"><h2>Liệu trình điều trị</h2><State query={list} empty={!list.data?.data?.length}><div className="list">{list.data?.data.map(row=><article className="card" key={row.id}><h3>{row.method}</h3><p>{labels[row.status]} · {row.done_sessions}/{row.planned_sessions} buổi</p><button className="button secondary small" onClick={()=>setId(row.id)}>Xem tiến độ</button></article>)}</div></State><Pager query={list} page={page} setPage={setPage}/>{id&&<State query={detail}>{p&&<article className="card"><h3>{p.method}</h3><p>{p.diagnosis} · Bác sĩ {p.dentist_name}</p><p>Mục tiêu {p.goal}</p><progress aria-label="Tiến độ liệu trình" value={Math.min(p.done_sessions,p.planned_sessions)} max={p.planned_sessions}/><p>{p.done_sessions}/{p.planned_sessions} buổi · {money(p.total_cost)}</p><ol>{p.sessions.map(row=><li key={row.id}>{date(row.visit_date)} · {row.content} · {money(row.cost)} · <Link to={'/ho-so-kham/'+row.medical_record_id}>Bệnh án</Link></li>)}</ol>{p.next_follow_up&&<p>Lần tái khám dự kiến {date(p.next_follow_up.due_from)}</p>}</article>}</State>}</section>
}
export default function FollowUps(){
 const [page,setPage]=useState(1),[filter,setFilter]=useState(''),[editing,setEditing]=useState(null)
 const q=useData('/me/follow-up-orders?'+new URLSearchParams({page,limit:20,status:filter}),5000)
 return <><Title title="Chăm sóc sau lần khám">Chọn giờ tái khám, theo dõi chỉ định và xem quá trình điều trị.</Title><div className="section-head"><label className="filter">Trạng thái<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}><option value="">Tất cả</option>{['open','booked','completed','cancelled',...(q.data?.meta?.care_enabled?['overdue']:[])].map(k=><option key={k} value={k}>{labels[k]||'Quá hạn'}</option>)}</select></label><Link className="inline-link" to="/thong-bao">Thông báo của tôi</Link></div><State query={q} empty={!q.data?.data?.length}><div className="list">{q.data?.data?.map(o=><article className="card" key={o.id}><span className="badge">{o.overdue?'Quá hạn':labels[o.status]}</span><h2>Tái khám dự kiến {date(o.due_from)}</h2><p>Khoảng dự kiến {date(o.due_from)} – {date(o.due_until)}</p><p>{o.patient_instructions}</p>{o.status==='open'&&<Link className="button" to={'/dat-lich?follow_up='+o.id+'&doctor='+o.dentist_id+'&date='+encodeURIComponent(o.due_from)}>Chọn giờ tái khám</Link>}{o.status==='booked'&&<><p>{o.appointment&&date(o.appointment.appointment_date)+' · '+o.appointment.start_time.slice(0,5)}</p><Link to="/lich-hen">Xem trạng thái lịch hẹn</Link>{o.appointment&&['pending','confirmed'].includes(o.appointment.status)&&<button className="button secondary small" onClick={()=>setEditing(editing===o.id?null:o.id)}>Đổi lịch tái khám</button>}</>}{editing===o.id&&o.appointment&&<ChangeAppointment order={o} onDone={()=>{setEditing(null);q.reload()}}/>}</article>)}</div></State><Pager query={q} page={page} setPage={setPage}/>{q.data?.meta?.care_enabled&&<Plans/>}</>
}
