import AppointmentTimeline from '../components/AppointmentTimeline'
import DateInput from '../DateInput'
import { money, date, today, labels, useResource, useAction } from './portal-shared'
import { State, Badge, Empty, Modal, Table, Pager } from './PortalUi'
import { lazy, useState } from 'react'
import { Link, NavLink, Navigate, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarDays, LayoutDashboard, Users, FileText, Pill, Clock, Bell, UserRound, Wallet, Receipt, History, Menu, LogOut, Smile, Stethoscope, ArrowRight, Printer, Plus, CalendarCheck, ClipboardCheck, Timer, BellRing, LockKeyhole } from 'lucide-react'
import api from '../lib/api'
import useAuthStore from '../stores/authStore'
import { homePath, roleNames, portalAllowed, hasPermission, appointmentPermission, canVisit, roleTitle } from '../lib/permissions'
import Notifications from '../components/Notifications'
import FollowUpsPage from '../pages/FollowUpsPage'
import RecordEditor from './RecordEditor'
import BankQrPayment from './BankQrPayment'
import DoctorSchedules from './DoctorSchedules'
import './portal.css'
import './portal-admin-shell.css'
import './doctor-dashboard.css'
import './doctor-sections.css'
import { getInitials } from '../lib/utils'
import './cashier-receipt.css'

const methods = {cash:'Tiền mặt',bank_transfer:'Chuyển khoản',qr_code:'Mã QR',card:'Thẻ'}
const doctorNav = [['follow-ups','Chỉ định tái khám',CalendarDays],['dashboard','Tổng quan',LayoutDashboard],['appointments','Lịch khám của tôi',CalendarDays],['patients','Bệnh nhân',Users],['records','Hồ sơ bệnh án',FileText],['prescriptions','Kê đơn thuốc',Pill],['schedules','Lịch làm việc của tôi',Clock],['notifications','Thông báo',Bell],['account','Tài khoản',UserRound]]
const cashierNav = [['dashboard','Tổng quan',LayoutDashboard],['invoices','Hóa đơn',Receipt],['payments','Thanh toán',Wallet],['patients','Bệnh nhân',Users],['transactions','Lịch sử giao dịch',History],['notifications','Thông báo',Bell],['account','Tài khoản',UserRound]]
const ServicesPage = lazy(() => import('../pages/ServicesPage'))
const MedicinesPage = lazy(() => import('../pages/MedicinesPage'))
const doctorCatalog = [
 ['services','Dịch vụ & chuyên khoa',Stethoscope,ServicesPage],
 ['medicines','Thuốc',Pill,MedicinesPage],
]
const doctorSectionTones = {
 appointments:'blue', patients:'violet', records:'teal', prescriptions:'green',
 schedules:'blue', notifications:'amber', account:'teal',
}

function DoctorSection({ entry, children }) {
 const [section,label,Icon]=entry
 const tone=doctorSectionTones[section]
 return <div className="doctor-section">
  {tone&&<section className="doctor-overview-intro">
   <span className="doctor-overview-icon" data-tone={tone}><Icon size={24} aria-hidden="true"/></span>
   <h2>{label}</h2>
  </section>}
  {children}
 </div>
}

function Stats({items}){return <div className="portal-stats">{items.map(([title,value,Icon])=><section className="portal-stat" key={title}><span className="portal-stat-icon"><Icon size={23}/></span><span>{title}</span><strong>{value}</strong></section>)}</div>}
function Dashboard({kind}) {
 const q=useResource('/portal/'+kind+'/dashboard'),d=q.data?.data
 if(kind==='doctor')return <State query={q}>{d&&<DoctorDashboard data={d} observedAt={q.dataUpdatedAt}/>}</State>
 return <State query={q}>{d&&<>
  <div className="portal-welcome"><div><span className="portal-eyebrow">DENTCARE · {date(d.date)}</span><h2>Thanh toán rõ ràng, chăm sóc trọn vẹn</h2><p>Theo dõi hóa đơn và các lượt thanh toán đã hoàn tất.</p></div><Wallet size={64}/></div>
  <><Stats items={[[ 'Hóa đơn chờ thanh toán',d.stats.waiting,Receipt],['Đã thanh toán hôm nay',d.stats.paid,FileText],['Doanh thu thực thu hôm nay',money(d.stats.revenue),Wallet],['Lượt tất toán hôm nay',d.stats.transactions,History]]}/>{d.billing_workflow&&<section className="portal-card"><h3>Bệnh nhân chờ thanh toán</h3><InvoiceTable rows={d.pending}/><Link to="/cashier/payments">Xem danh sách chờ thanh toán</Link></section>}<section className="portal-card"><h3>Hóa đơn gần đây</h3><InvoiceTable rows={d.recent}/><Link className="btn btn-primary" to="/cashier/invoices">Quản lý hóa đơn <ArrowRight size={16}/></Link></section></>
 </>}</State>
}

function DoctorDashboard({ data, observedAt }) {
 const user=useAuthStore(s=>s.user)
 const canAppointments=hasPermission(user,'appointments.view')
 const canSchedules=hasPermission(user,'schedules.view')
 const metrics=[
  ['Lịch khám hôm nay',data.stats.appointments,CalendarDays,'blue'],
  ['Bệnh nhân hôm nay',data.stats.patients,Users,'violet'],
  ['Ca đang chờ',data.stats.waiting,Timer,'amber'],
  ['Ca đang khám',data.stats.in_progress,Stethoscope,'teal'],
  ['Ca đã hoàn thành',data.stats.completed,ClipboardCheck,'green'],
 ]
 const queues=[
  ['checked_in','Bệnh nhân chờ khám',Timer,'amber'],
  ['in_progress','Bệnh nhân đang khám',Stethoscope,'teal'],
  ['completed','Bệnh nhân đã khám',ClipboardCheck,'green'],
  ['upcoming','Lịch chưa check-in',CalendarDays,'blue'],
 ]
 const appointments=data.appointments||[]
 const notifications=data.notifications||[]

 return <div className="doctor-overview">
  <section className="doctor-overview-intro">
   <span className="doctor-overview-icon" data-tone="teal"><Stethoscope size={25} aria-hidden="true"/></span>
   <div><h2>Tổng quan phòng khám</h2><p><CalendarDays size={15} aria-hidden="true"/> {date(data.date)}</p></div>
   {canAppointments&&<Link className="btn btn-primary" to="/doctor/appointments">Xem lịch khám <ArrowRight size={16} aria-hidden="true"/></Link>}
  </section>

  <div className="doctor-overview-metrics">
   {metrics.map(([label,value,Icon,tone])=><section className="doctor-overview-metric" key={label}>
    <span className="doctor-overview-icon" data-tone={tone}><Icon size={19} aria-hidden="true"/></span>
    <div><small>{label}</small><strong>{value}</strong></div>
   </section>)}
  </div>

  <div className="doctor-overview-columns">
   <section className="portal-card">
    <h3><CalendarCheck size={19} aria-hidden="true"/> Ca sắp tới</h3>
    {data.next?<Link className="doctor-overview-next" to={'/doctor/appointments?appointment='+data.next.id+'&date='+data.next.appointment_date}>
     <strong>{data.next.start_time?.slice(0,5)}</strong>
     <div><b>{data.next.patient?.full_name || 'Bệnh nhân'}</b><small>{data.next.appointment_code}</small></div>
     <ArrowRight size={16} aria-hidden="true"/>
    </Link>:<Empty text="Không còn ca sắp tới hôm nay"/>}
    <h3><Clock size={19} aria-hidden="true"/> {canSchedules?'Lịch làm việc hôm nay':'Chưa có quyền xem lịch làm việc'}</h3>
    {data.schedules?.length?data.schedules.map(slot=><div className="doctor-overview-row" key={slot.id}>
     <strong>{slot.start_time.slice(0,5)} – {slot.end_time.slice(0,5)}</strong>
     <span>{slot.slot_duration_minutes} phút/lượt · {slot.is_available?'Đang mở':'Tạm nghỉ'}</span>
    </div>):<Empty text="Chưa được phân ca hôm nay"/>}
   </section>

   <section className="portal-card">
    <h3><BellRing size={19} aria-hidden="true"/> Thông báo mới</h3>
    {notifications.length?notifications.map(item=><article className="doctor-overview-notice" key={item.id}>
     <strong>{item.title}</strong><p>{item.message}</p>
    </article>):<Empty text="Bạn đã đọc hết thông báo"/>}
    <Link className="doctor-overview-link" to="/doctor/notifications">Xem tất cả thông báo <ArrowRight size={15} aria-hidden="true"/></Link>
   </section>
  </div>

  {canAppointments?<div className="doctor-overview-queues">
   {queues.map(([status,title,Icon,tone])=>{
    const rows=appointments.filter(row=>status==='upcoming'?['pending','confirmed'].includes(row.status):row.status===status)
    return <details className="portal-card" key={status} open={rows.length>0 || undefined}>
     <summary><span className="doctor-overview-icon" data-tone={tone}><Icon size={17} aria-hidden="true"/></span><strong>{title}</strong><span className="doctor-overview-count">{rows.length}</span></summary>
     <AppointmentTable rows={rows} observedAt={observedAt}/>
    </details>
   })}
  </div>:<section className="portal-card"><Empty text="Chưa có quyền xem lịch khám"/></section>}
 </div>
}
function AppointmentTable({rows=[],onSelect,queueOffset,observedAt}) {
 if (!rows.length) return <Empty text="Không có lịch khám trong khoảng đã chọn"/>
 return <Table heads={['Ngày / giờ','Bệnh nhân','Dịch vụ / lý do khám','Trạng thái','Ghi chú','Chi tiết']}>
  {rows.map((appointment,index)=>{
   const checkIn=appointment.timeline?.find(step=>step.event==='check_in')
   const accepted=appointment.timeline?.some(step=>step.event==='accept')
   const waitMinutes=observedAt&&checkIn?Math.max(0,Math.floor((observedAt-Date.parse(checkIn.at))/60000)):null
   return <tr key={appointment.id}>
    <td>{queueOffset!=null&&<small>STT {queueOffset+index+1}</small>}{date(appointment.appointment_date)}<small>{appointment.start_time?.slice(0,5)}</small></td>
    <td><strong>{appointment.patient?.full_name}</strong><small>{appointment.appointment_code} · {appointment.patient?.patient_code}</small>
     {appointment.status==='checked_in'&&checkIn&&<small>Đã đến lúc {new Date(checkIn.at).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'})}{waitMinutes!=null&&' · Chờ '+waitMinutes+' phút'}</small>}
    </td>
    <td>{appointment.reason||appointment.specialization?.name||'Chưa chỉ định'}</td>
    <td><Badge value={appointment.status}/>{appointment.visit_status==='awaiting_payment'&&<small>Chờ thanh toán</small>}{appointment.visit_status==='completed'&&<small>Đã hoàn tất thanh toán</small>}{appointment.status==='checked_in'&&accepted&&<small>Đã tiếp nhận</small>}</td>
    <td>{appointment.notes||'—'}</td>
    <td>{onSelect?<button className="btn btn-secondary btn-sm" onClick={()=>onSelect(appointment)}>Xem</button>:<Link to={'/doctor/appointments?appointment='+appointment.id+'&date='+appointment.appointment_date}>Mở</Link>}</td>
   </tr>
  })}
 </Table>
}
function Appointments(){
 const user=useAuthStore(s=>s.user)
 const location=useLocation(), params=new URLSearchParams(location.search)
 const [day,setDay]=useState(params.get('date')||today()),[status,setStatus]=useState(''),[page,setPage]=useState(1),[selectedRow,setSelectedRow]=useState(null),[editor,setEditor]=useState(null)
 const [linkedId,setLinkedId]=useState(params.get('appointment'))
 const linked=useResource(/^\d+$/.test(linkedId||'')?'/appointments/'+linkedId:null)
 const selected=selectedRow||linked.data?.data
 const closeAppointment=()=>{setSelectedRow(null);setLinkedId(null)}
 const q=useResource('/appointments?'+new URLSearchParams({date:day,status,page,limit:15,timeline:1}))
 const action=useAction(({id,status})=>api.put('/appointments/'+id+'/status',{status}),'Đã cập nhật lịch khám')
 const transitions={pending:[],confirmed:[],checked_in:selected?.timeline?.some(step=>step.event==='accept')?['in_progress']:['accepted'],in_progress:['completed']}
 const actionText={accepted:'Tiếp nhận',in_progress:'Bắt đầu khám',completed:'Hoàn thành khám'}
 return <><div className="portal-toolbar"><label>Ngày khám<DateInput className="form-control" type="date" value={day} onChange={e=>{setDay(e.target.value);setPage(1)}}/></label><button className="btn btn-secondary" onClick={()=>{setDay(today());setPage(1)}}>Hôm nay</button><label>Trạng thái<select className="form-control" value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Tất cả trạng thái</option>{Object.keys(transitions).concat(['completed','cancelled','no_show']).map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label></div><section className="portal-card"><h3>{status==='checked_in'?'Hàng chờ khám':'Lịch khám được phân công'}</h3><button className="btn btn-secondary" onClick={()=>{setStatus(status==='checked_in'?'':'checked_in');setPage(1)}}>{status==='checked_in'?'Xem tất cả lịch':'Xem hàng chờ khám'}</button><State query={q}><AppointmentTable rows={q.data?.data||[]} onSelect={setSelectedRow} observedAt={q.dataUpdatedAt} queueOffset={status==='checked_in'?(page-1)*15:undefined}/><Pager meta={q.data?.meta} page={page} setPage={setPage}/></State></section>{selected&&<Modal title={'Lịch khám '+selected.appointment_code} onClose={closeAppointment}><dl className="portal-details"><dt>Bệnh nhân</dt><dd>{selected.patient.full_name} · {selected.patient.phone}</dd><dt>Ngày / giờ</dt><dd>{date(selected.appointment_date)} · {selected.start_time}</dd><dt>Dịch vụ / lý do</dt><dd>{selected.reason||'—'}</dd><dt>Ghi chú</dt><dd>{selected.notes||'—'}</dd><dt>Trạng thái</dt><dd><Badge value={selected.status}/></dd></dl><AppointmentTimeline events={selected.timeline}/><div className="portal-actions">{(transitions[selected.status]||[]).filter(status=>hasPermission(user,appointmentPermission(status))).map(s=><button disabled={action.isPending} className="btn btn-primary" key={s} onClick={()=>action.mutate({id:selected.id,status:s},{onSuccess:closeAppointment})}>{actionText[s]}</button>)}{hasPermission(user,'medical_records.view')&&['checked_in','in_progress','completed'].includes(selected.status)&&<button className="btn btn-secondary" onClick={()=>{setEditor({appointment:selected});closeAppointment()}}>Mở bệnh án</button>}</div></Modal>}{editor&&<RecordEditor seed={editor} onClose={()=>setEditor(null)}/>}</>
}
function Patients({kind}) {
 const [search,setSearch]=useState(''),[page,setPage]=useState(1),[id,setId]=useState(null)
 const q=useResource('/patients?'+new URLSearchParams({search,page,limit:15}))
 return <><div className="portal-toolbar"><label>Tìm bệnh nhân<input className="form-control" placeholder="Họ tên, mã bệnh nhân, số điện thoại…" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label></div><section className="portal-card"><State query={q}>{q.data?.data.length?<Table heads={['Mã bệnh nhân','Họ tên','Điện thoại','Ngày sinh','Thông tin']}>{q.data.data.map(p=><tr key={p.id}><td>{p.patient_code}</td><td>{p.full_name}</td><td>{p.phone}</td><td>{date(p.date_of_birth)}</td><td><button className="btn btn-secondary btn-sm" onClick={()=>setId(p.id)}>Xem</button></td></tr>)}</Table>:<Empty/>}<Pager meta={q.data?.meta} page={page} setPage={setPage}/></State></section>{id&&<PatientDetail kind={kind} id={id} basic={q.data?.data.find(p=>p.id===id)} onClose={()=>setId(null)}/>}</>
}
function PatientDetail({id,kind,basic,onClose}){
 const q=useResource(kind==='doctor'?'/patients/'+id:null),p=kind==='doctor'?q.data?.data:basic
 return <Modal title="Thông tin bệnh nhân" onClose={onClose}>{kind==='doctor'&&q.isPending?<div className="portal-state">Đang tải…</div>:q.isError?<p role="alert">Không thể tải bệnh nhân.</p>:p&&<><dl className="portal-details">{[['Họ tên',p.full_name],['Mã bệnh nhân',p.patient_code],['Điện thoại',p.phone],['Email',p.email],['Ngày sinh',date(p.date_of_birth)],['Địa chỉ',p.address],...(kind==='doctor'?[['Dị ứng',p.allergies],['Tiền sử',p.medical_notes]]:[])].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'Chưa cập nhật'}</dd></div>)}</dl>{kind==='doctor'&&<><h3>Lịch sử khám với bác sĩ phụ trách (5 lần gần nhất)</h3><AppointmentTable rows={p.appointments||[]}/><h3>Bệnh án và điều trị (10 lần gần nhất)</h3>{p.medicalRecords?.length?p.medicalRecords.map(r=><article className="portal-list-row" key={r.id}><div><strong>{r.record_code} · {date(r.visit_date)}</strong><p>{r.diagnosis||'Chưa có chẩn đoán'}</p><p>{r.treatment_plan}</p>{r.treatments?.map(t=><p key={t.id}>{t.service?.name} × {t.quantity}</p>)}</div><Link to={'/doctor/records?record='+r.id} onClick={onClose}>Mở bệnh án</Link></article>):<Empty text="Chưa có bệnh án trong phạm vi được phân công"/>}</>}</>}</Modal>
}
function Records({prescriptions=false}){
 const user=useAuthStore(s=>s.user)
 const location=useLocation(),initial=new URLSearchParams(location.search).get('record')
 const [search,setSearch]=useState(''),[page,setPage]=useState(1),[editor,setEditor]=useState(initial?{id:initial}:null)
 const q=useResource('/medical-records?'+new URLSearchParams({search,page,limit:15}))
 return <><div className="portal-toolbar"><label>Tìm hồ sơ<input className="form-control" placeholder="Tên, mã bệnh nhân, số điện thoại…" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label>{hasPermission(user,'medical_records.create')&&<Link to="/doctor/appointments" className="btn btn-primary"><Plus size={16}/>Tạo bệnh án từ lịch khám</Link>}</div><section className="portal-card"><p className="portal-muted">{prescriptions?'Chọn hồ sơ để kê thuốc từ danh mục hiện có. Đơn thuốc được lưu cùng bệnh án.':'Hồ sơ khám và các dịch vụ điều trị do bạn phụ trách.'}</p><State query={q}>{q.data?.data.length?<Table heads={['Mã hồ sơ','Ngày khám','Bệnh nhân','Chẩn đoán','Trạng thái','Thao tác']}>{q.data.data.map(r=><tr key={r.id}><td>{r.record_code}</td><td>{date(r.visit_date)}</td><td>{r.patient?.full_name}</td><td>{r.diagnosis||'Chưa cập nhật'}</td><td><Badge value={r.status}/></td><td><button className="btn btn-secondary btn-sm" onClick={()=>setEditor({id:r.id,prescriptions})}>{prescriptions?'Kê / xem đơn':'Xem / cập nhật'}</button></td></tr>)}</Table>:<Empty/>}<Pager meta={q.data?.meta} page={page} setPage={setPage}/></State></section>{editor&&<RecordEditor seed={editor} onClose={()=>setEditor(null)}/>}</>
}
function InvoiceTable({rows,onSelect}){return rows.length?<Table heads={['Mã hóa đơn','Bệnh nhân','Ngày khám / tạo','Thành tiền','Trạng thái','Thao tác']}>{rows.map(i=><tr key={i.id}><td>{i.invoice_code}</td><td>{i.patient?.full_name}</td><td>{date(i.appointment?.appointment_date||i.created_at)}</td><td>{money(i.total_amount)}</td><td><Badge value={i.payment_status}/>{i.payment_simulated&&<small className="portal-muted"> · Mô phỏng · {i.simulation_confirmation_pending?'Chờ thu ngân xác nhận':'Đã xác nhận'}</small>}</td><td>{onSelect?<button className="btn btn-secondary btn-sm" onClick={()=>onSelect(i.id)}>Chi tiết</button>:<Link to="/cashier/invoices">Mở</Link>}</td></tr>)}</Table>:<Empty text="Chưa có hóa đơn phù hợp"/>}
function Invoices({mode}){
 const billing=useResource(mode==='transactions'?'/portal/cashier/transactions':null)
 return billing.data?.data?.enabled?<BillingTransactions/>:<InvoiceList mode={mode}/>
}
function InvoiceList({mode}){
 const user=useAuthStore(s=>s.user)
 const [status,setStatus]=useState(mode==='transactions'?'paid':mode==='payments'?'outstanding':''),[page,setPage]=useState(1),[selected,setSelected]=useState(null),[create,setCreate]=useState(false),[search,setSearch]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('')
 const q=useResource('/invoices?'+new URLSearchParams({page,limit:15,payment_status:status,search,start_date:from,end_date:to,...(mode==='transactions'?{date_field:'payment_date'}:{})}))
 return <><div className="portal-toolbar"><label>Tìm hóa đơn<input className="form-control" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}} placeholder="Mã hóa đơn, tên, SĐT hoặc mã bệnh nhân…"/></label><label>Trạng thái<select className="form-control" value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Tất cả</option>{['outstanding','unpaid','partial','paid','refunded'].map(s=><option key={s} value={s}>{s==='outstanding'?'Còn phải thanh toán':labels[s]}</option>)}</select></label><label>Từ ngày<DateInput className="form-control" type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/></label><label>Đến ngày<DateInput className="form-control" type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1)}}/></label>{mode==='invoices'&&hasPermission(user,'invoices.create')&&<button className="btn btn-primary" onClick={()=>setCreate(true)}><Plus size={16}/>Lập hóa đơn</button>}</div>{mode==='transactions'&&<p className="portal-muted">Lịch sử các hóa đơn thanh toán. Thời gian và người thu tiền là thông tin thanh toán gần nhất trên hóa đơn.</p>}<section className="portal-card"><State query={q}><InvoiceTable rows={q.data?.data||[]} onSelect={setSelected}/><Pager meta={q.data?.meta} page={page} setPage={setPage}/></State></section>{selected&&<InvoiceDetail id={selected} onClose={()=>setSelected(null)}/ >}{create&&<CreateInvoice onClose={()=>setCreate(false)} onCreated={id=>{setCreate(false);setSelected(id)}}/>}</>
}

const billingStatuses={pending:'Chờ thanh toán',success:'Thành công',failed:'Thất bại',expired:'Hết hạn'}
function BillingTransactions(){
 const [filters,setFilters]=useState({search:'',status:'',start_date:'',end_date:''}),[page,setPage]=useState(1)
 const set=(key,value)=>{setFilters({...filters,[key]:value});setPage(1)}
 const q=useResource('/portal/cashier/transactions?'+new URLSearchParams({...filters,page,limit:15}))
 const rows=q.data?.data?.rows||[]
 return <><div className="portal-toolbar"><label>Tìm giao dịch<input className="form-control" value={filters.search} onChange={e=>set('search',e.target.value)} placeholder="Mã hóa đơn, tên, SĐT hoặc mã bệnh nhân"/></label><label>Trạng thái<select className="form-control" value={filters.status} onChange={e=>set('status',e.target.value)}><option value="">Tất cả</option>{Object.entries(billingStatuses).map(([status,label])=><option key={status} value={status}>{label}</option>)}</select></label><label>Từ ngày<DateInput className="form-control" value={filters.start_date} onChange={e=>set('start_date',e.target.value)}/></label><label>Đến ngày<DateInput className="form-control" value={filters.end_date} onChange={e=>set('end_date',e.target.value)}/></label></div><section className="portal-card"><State query={q}>{rows.length?<Table heads={['Mã giao dịch','Hóa đơn','Bệnh nhân','Phương thức','Số tiền','Trạng thái','Thời gian']}>{rows.map(row=><tr key={row.code}><td>{row.code}</td><td>{row.invoice_code}</td><td>{row.full_name}</td><td>{methods[row.method]||'Không phát sinh phí'}{row.simulated?' · Mô phỏng':''}</td><td>{money(row.amount)}</td><td>{billingStatuses[row.status]}</td><td>{new Date(row.processed_at||row.created_at).toLocaleString('vi-VN')}</td></tr>)}</Table>:<Empty text="Chưa có giao dịch trong khoảng đã chọn"/>}<Pager meta={q.data?.meta} page={page} setPage={setPage}/></State></section></>
}
export function CreateInvoice({onClose,onCreated}){
 const q=useResource('/portal/cashier/billable-records'),[id,setId]=useState(''),[discount,setDiscount]=useState(0),[notes,setNotes]=useState('')
 const action=useAction(()=>api.post('/portal/cashier/invoices/from-record/'+id,{discount_amount:Number(discount),notes}),'Đã lập hóa đơn')
 const record=q.data?.data.find(r=>r.id===Number(id)),subtotal=record?.treatments.reduce((n,t)=>n+Number(t.total_price),0)||0
 return <Modal title="Lập hóa đơn từ dịch vụ đã điều trị" onClose={onClose}><button type="button" className="btn btn-secondary" onClick={()=>q.refetch()}>Làm mới hồ sơ chờ lập hóa đơn</button><State query={q}><form onSubmit={e=>{e.preventDefault();action.mutate(undefined,{onSuccess:r=>onCreated(r.data.data.id)})}}><label className="portal-field">Hồ sơ hoàn tất chưa lập hóa đơn<select className="form-control" required value={id} onChange={e=>setId(e.target.value)}><option value="">Chọn bệnh nhân / hồ sơ khám</option>{q.data?.data.map(r=><option value={r.id} key={r.id}>{r.record_code} · {r.patient.full_name} · {date(r.visit_date)}</option>)}</select></label>{q.data?.data.length===0&&<Empty text="Chưa có hồ sơ đủ điều kiện lập hóa đơn. Bác sĩ cần lưu bệnh án ở trạng thái Hoàn thiện, thêm dịch vụ đã điều trị và bấm Hoàn thành khám. Hồ sơ đã có hóa đơn không xuất hiện ở đây."/>}{record&&<><Table heads={['Dịch vụ','Số lượng','Đơn giá','Thành tiền']}>{record.treatments.map(t=><tr key={t.id}><td>{t.service.name}</td><td>{t.quantity}</td><td>{money(t.unit_price)}</td><td>{money(t.total_price)}</td></tr>)}</Table><label className="portal-field">Giảm giá (VNĐ)<input className="form-control" type="number" min="0" max={subtotal} step="0.01" value={discount} onChange={e=>setDiscount(e.target.value)}/></label><label className="portal-field">Ghi chú<textarea className="form-control" value={notes} onChange={e=>setNotes(e.target.value)}/></label><h3>Thành tiền: {money(subtotal-Number(discount))}</h3><button disabled={action.isPending} className="btn btn-primary">Tạo hóa đơn</button></>}</form></State></Modal>
}
function InvoiceDetail({id,onClose}){
 const user=useAuthStore(s=>s.user)
 const q=useResource('/invoices/'+id),[method,setMethod]=useState('cash'),[confirm,setConfirm]=useState(false)
 const [received,setReceived]=useState(''),[qr,setQr]=useState(null),[discount,setDiscount]=useState(''),[discountMode,setDiscountMode]=useState('amount')
 const createQr=useAction(()=>api.post('/portal/cashier/invoices/'+id+'/qr'),'Đã tạo QR mô phỏng')
 const finishQr=useAction(status=>api.put('/portal/cashier/invoices/'+id+'/qr/'+qr.code,{status}),'Đã xử lý giao dịch QR')
 const saveDiscount=useAction(()=>api.put('/portal/cashier/invoices/'+id+'/discount',discountMode==='percent'?{discount_percent:discount}:{discount_amount:discount}),'Đã lưu giảm giá')
 const action=useAction(()=>api.put('/portal/cashier/invoices/'+id+'/settle',{payment_method:method,...(method==='cash'?{received_amount:received}:{})}),'Thanh toán thành công')
 const acknowledge=useAction(()=>api.put('/portal/cashier/invoices/'+id+'/confirm-simulation',{}),'Đã xác nhận thanh toán mô phỏng')
 const i=q.data?.data, due=Number(i?.total_amount)-Number(i?.paid_amount)
 const percentDiscount=discountMode==='percent'
 const discountLimit=percentDiscount?100:Number(i?.subtotal)
 const discountValid=/^\d{1,10}(?:\.\d{1,2})?$/.test(discount)&&Number(discount)<=discountLimit
 const percentPreview=Math.round(Math.round(Number(i?.subtotal)*100)*Math.round(Number(discount)*100)/10000)/100
 const payosEnabled=i?.bank_qr_enabled===true
 const paymentMethod=payosEnabled&&method==='qr_code'?'bank_transfer':method
 const active=i&&['unpaid','partial'].includes(i.payment_status)
 const canPay=hasPermission(user,'invoices.pay')
 const canConfirmQr=hasPermission(user,'invoices.confirm_simulation')
 return <Modal title="Chi tiết hóa đơn" onClose={onClose}><State query={q}>{i&&<><article className="portal-receipt cashier-receipt" id="dentcare-receipt">
  <header className="receipt-heading">
   <div className="cashier-receipt-brand">
    <span className="cashier-receipt-icon"><Receipt size={23} aria-hidden="true"/></span>
    <div><p>DentCare</p><h3>Hóa đơn dịch vụ nha khoa</h3></div>
   </div>
   <div className="cashier-receipt-id"><strong>{i.invoice_code}</strong><Badge value={i.payment_status}/></div>
  </header>
  {i.payment_simulated&&<p className="cashier-receipt-simulated"><strong>Thanh toán mô phỏng · Không thu tiền thật</strong></p>}
  <div className="cashier-receipt-info">
   <section>
    <h4>Thông tin bệnh nhân</h4>
    <dl>
     <div><dt>Bệnh nhân</dt><dd>{i.patient.full_name}</dd></div>
     <div><dt>Mã bệnh nhân</dt><dd>{i.patient.patient_code}</dd></div>
     <div><dt>Điện thoại</dt><dd>{i.patient.phone||'—'}</dd></div>
    </dl>
   </section>
   <section>
    <h4>Khám và thanh toán</h4>
    <dl>
     <div><dt>Bác sĩ điều trị</dt><dd>{i.appointment?.dentist?.full_name||'—'}</dd></div>
     <div><dt>Ngày khám</dt><dd>{date(i.appointment?.appointment_date)}</dd></div>
     <div><dt>Ngày thanh toán</dt><dd>{i.payment_date?new Date(i.payment_date).toLocaleString('vi-VN'):'Chưa thanh toán'}</dd></div>
     <div><dt>Thu ngân</dt><dd>{i.payment_simulated?(i.simulation_confirmation_pending?'Chờ thu ngân xác nhận':(i.cashier?.full_name||'Thu ngân')+' · Đã xác nhận mô phỏng'):i.cashier?.full_name||'—'}</dd></div>
     {i.transaction&&<>
      <div><dt>Mã giao dịch</dt><dd>{i.transaction.code}</dd></div>
      {i.transaction.received_amount!=null&&<>
       <div><dt>Tiền khách đưa</dt><dd>{money(i.transaction.received_amount)}</dd></div>
       <div><dt>Tiền thừa</dt><dd>{money(i.transaction.change_amount)}</dd></div>
      </>}
     </>}
    </dl>
   </section>
  </div>
  <div className="cashier-receipt-items">
   <Table heads={['Dịch vụ','Đơn giá','Số lượng','Giảm (%)','Thành tiền']}>{i.items.map(item=><tr key={item.id}><td>{item.description}</td><td>{money(item.unit_price)}</td><td>{item.quantity}</td><td>{Number(item.discount_percent)}</td><td>{money(item.total_price)}</td></tr>)}</Table>
  </div>
  <div className="cashier-receipt-bottom">
   <div>
    <p>Phương thức thanh toán</p>
    <strong>{methods[i.payment_method]||'Chưa thanh toán'}{i.payment_simulated?' (mô phỏng)':''}</strong>
    {i.notes&&<div className="cashier-receipt-notes"><p>Ghi chú</p><span>{i.payment_simulated?i.notes.split('\n').slice(1).join('\n'):i.notes}</span></div>}
   </div>
   <dl className="cashier-receipt-totals">
    <div><dt>Tạm tính</dt><dd>{money(i.subtotal)}</dd></div>
    <div><dt>Giảm giá</dt><dd>{money(i.discount_amount)}</dd></div>
    <div><dt>Thuế</dt><dd>{money(i.tax_amount)}</dd></div>
    <div><dt>Thành tiền</dt><dd>{money(i.total_amount)}</dd></div>
    <div><dt>Đã thanh toán</dt><dd>{money(i.paid_amount)}</dd></div>
    <div className="cashier-receipt-due"><dt>Còn phải trả</dt><dd>{money(due)}</dd></div>
   </dl>
  </div>
 </article><div className="cashier-payment-tools"><div className="cashier-payment-print"><button className="btn btn-secondary" onClick={()=>window.print()}><Printer size={16}/>In hóa đơn</button>{hasPermission(user,'invoices.confirm_simulation')&&i.simulation_confirmation_pending&&<button className="btn btn-primary" disabled={acknowledge.isPending} onClick={()=>acknowledge.mutate()}>Xác nhận mô phỏng · Không thu tiền thật</button>}</div>{canPay&&active&&<section className="cashier-payment-panel"><h3><Wallet size={18} aria-hidden="true"/> Thanh toán</h3><div className="cashier-payment-fields"><label>Phương thức thanh toán<select className="form-control" value={paymentMethod} onChange={e=>{setMethod(e.target.value);setConfirm(false)}}>{Object.entries(methods).filter(([v])=>!payosEnabled||v!=='qr_code').map(([v,t])=><option key={v} value={v}>{payosEnabled&&v==='bank_transfer'?'Chuyển khoản (VietQR payOS)':t}</option>)}</select></label>{i.billing_workflow&&method==='cash'&&due>0&&<label>Tiền khách đưa<input className="form-control" type="number" min={due} step="0.01" value={received} onChange={e=>{setReceived(e.target.value);setConfirm(false)}}/></label>}{i.billing_workflow&&method==='cash'&&due>0&&<div className="cashier-payment-change"><span>Tiền thừa</span><strong>{money(Math.max(0,Number(received)-due))}</strong></div>}</div><div className="cashier-payment-submit">{payosEnabled&&paymentMethod==='bank_transfer'&&due>0?<BankQrPayment id={id} refreshInvoice={q.refetch}/>:!payosEnabled&&i.billing_workflow&&method==='qr_code'&&due>0?<button className="btn btn-primary" disabled={createQr.isPending||Number(i.paid_amount)>0} onClick={()=>createQr.mutate(undefined,{onSuccess:r=>setQr(r.data.data)})}>{qr?'Tạo lại QR':'Tạo QR mô phỏng'}</button>:<button className="btn btn-primary" disabled={action.isPending||(i.billing_workflow&&method==='cash'&&due>0&&(!received||Number(received)<due))} onClick={()=>setConfirm(true)}>Xác nhận thanh toán</button>}</div></section>}{i.billing_workflow&&active&&hasPermission(user,'invoices.create')&&Number(i.paid_amount)===0&&<section className="cashier-payment-panel"><h3><Receipt size={18} aria-hidden="true"/> Giảm giá</h3><div className="cashier-discount-fields"><label>Hình thức<select className="form-control" value={discountMode} onChange={e=>{setDiscountMode(e.target.value);setDiscount('')}}><option value="amount">Theo số tiền (VNĐ)</option><option value="percent">Theo phần trăm (%)</option></select></label><label>{percentDiscount?'Mức giảm (%)':'Số tiền giảm (VNĐ)'}<input type="number" className="form-control" min="0" max={discountLimit} step="0.01" value={discount} onChange={e=>setDiscount(e.target.value)}/></label>{percentDiscount&&discountValid&&<div className="cashier-payment-change"><span>Số tiền giảm dự kiến</span><strong>{money(percentPreview)}</strong></div>}<button className="btn btn-secondary" disabled={!discountValid||saveDiscount.isPending} onClick={()=>saveDiscount.mutate(undefined,{onSuccess:()=>{setQr(null);setDiscount('')}})}>Áp dụng giảm giá</button></div></section>}</div>{!payosEnabled&&active&&method==='qr_code'&&qr&&<section className="portal-card"><h3>Thanh toán mô phỏng</h3><p>Không phát sinh giao dịch ngân hàng thật.</p>{qr.status==='pending'&&qr.qr_image&&<img width="180" height="180" src={qr.qr_image} alt="Mã QR giao dịch mô phỏng"/>}<p>{i.invoice_code} · {money(qr.amount)}</p><p>Mã giao dịch {qr.code}</p><p>Hết hạn {new Date(qr.expires_at).toLocaleString('vi-VN')}</p><p>{billingStatuses[qr.status]}</p>{canConfirmQr&&qr.status==='pending'&&<div className="portal-actions">{[['success','Xác nhận QR mô phỏng'],['failed','Đánh dấu thất bại']].map(([status,label])=><button key={status} className="btn btn-secondary" disabled={finishQr.isPending} onClick={()=>finishQr.mutate(status,{onSuccess:r=>setQr(r.data.data.payment)})}>{label}</button>)}</div>}</section>}{canPay&&confirm&&active&&!(payosEnabled&&paymentMethod==='bank_transfer')&&<div className="portal-confirm"><p>Đã nhận đủ <strong>{money(Number(i.total_amount)-Number(i.paid_amount))}</strong> qua <strong>{methods[method]}</strong> cho hóa đơn {i.invoice_code}?</p><button className="btn btn-primary" disabled={action.isPending} onClick={()=>action.mutate(undefined,{onSuccess:()=>setConfirm(false)})}>Đã nhận tiền · Hoàn tất</button><button className="btn btn-secondary" disabled={action.isPending} onClick={()=>setConfirm(false)}>Quay lại</button></div>}</>}</State></Modal>
}
function NotificationPage(){
 const [page,setPage]=useState(1),q=useResource('/notifications?page='+page+'&limit=15')
 const action=useAction(id=>api.patch(id?'/notifications/'+id+'/read':'/notifications/read-all'),'Đã đánh dấu đã đọc')
 return <section className="portal-card"><div className="portal-actions"><h3>{q.data?.data.unreadCount||0} thông báo chưa đọc</h3><button className="btn btn-secondary" disabled={action.isPending} onClick={()=>action.mutate(null)}>Đọc tất cả</button></div><State query={q}>{q.data?.data.notifications.length?q.data.data.notifications.map(n=><article className={'portal-notification '+(!n.is_read?'unread':'')} key={n.id}><Bell size={20}/><div><strong>{n.title}</strong><p>{n.message}</p><small>{new Date(n.created_at).toLocaleString('vi-VN')}</small></div>{!n.is_read&&<button className="btn btn-secondary btn-sm" disabled={action.isPending} onClick={()=>action.mutate(n.id)}>Đã đọc</button>}</article>):<Empty text="Chưa có thông báo"/>}<Pager meta={q.data?.meta} page={page} setPage={setPage}/></State></section>
}
function Account(){
 const {user,updateUser}=useAuthStore(),[form,setForm]=useState({full_name:user.full_name,phone:user.phone||'',address:user.address||''}),[password,setPassword]=useState({current_password:'',new_password:''})
 const save=useAction(()=>api.put('/auth/me',form),'Đã cập nhật tài khoản'),change=useAction(()=>api.put('/auth/change-password',password),'Đã đổi mật khẩu')
 return <div className="portal-columns"><form className="portal-card" onSubmit={e=>{e.preventDefault();save.mutate(undefined,{onSuccess:r=>updateUser(r.data.data)})}}><h3><UserRound size={18} aria-hidden="true"/> Thông tin cá nhân</h3><p className="portal-muted">{user.email} · {user.roles.map(r=>r.display_name).join(', ')}</p>{[['full_name','Họ tên'],['phone','Số điện thoại'],['address','Địa chỉ']].map(([k,t])=><label className="portal-field" key={k}>{t}<input className="form-control" required={k!=='address'} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}<button className="btn btn-primary" disabled={save.isPending}>Lưu thông tin</button></form><form className="portal-card" onSubmit={e=>{e.preventDefault();change.mutate(undefined,{onSuccess:()=>setPassword({current_password:'',new_password:''})})}}><h3><LockKeyhole size={18} aria-hidden="true"/> Đổi mật khẩu</h3>{[['current_password','Mật khẩu hiện tại'],['new_password','Mật khẩu mới']].map(([k,t])=><label className="portal-field" key={k}>{t}<input className="form-control" type="password" required minLength={k==='new_password'?6:1} autoComplete={k==='new_password'?'new-password':'current-password'} value={password[k]} onChange={e=>setPassword({...password,[k]:e.target.value})}/></label>)}<button className="btn btn-primary" disabled={change.isPending}>Đổi mật khẩu</button></form></div>
}
export default function Portal({kind}){
 const {user,isAuthenticated,logout}=useAuthStore(),cache=useQueryClient(),location=useLocation(),[open,setOpen]=useState(false)
 const roles=roleNames(user)
 const catalog=kind==='doctor'&&user?.rbac_enabled?doctorCatalog.filter(([path])=>canVisit(user,'/'+path)):[]
 const nav=[...(kind==='doctor'?doctorNav:cashierNav).filter(([path])=>portalAllowed(user,kind,path)),...catalog]
 const section=location.pathname.split('/')[2]||'dashboard',entry=nav.find(([path])=>path===section)
 if(!isAuthenticated)return <Navigate to="/login" replace/>
 if(!roles.includes('admin')&&!roles.includes(kind==='doctor'?'dentist':'cashier'))return <Navigate to={homePath(user)} replace/>
 if(!entry)return <Navigate to={homePath(user)} replace/>
 const title=kind==='doctor'?'Bác sĩ':'Thu ngân'
 let content
 if(section==='follow-ups')content=<FollowUpsPage/>
 else if(section==='dashboard')content=<Dashboard kind={kind}/>
 else if(section==='appointments')content=<Appointments/>
 else if(section==='patients')content=<Patients kind={kind}/>
 else if(section==='records'||section==='prescriptions')content=<Records prescriptions={section==='prescriptions'}/>
 else if(section==='schedules')content=<DoctorSchedules/>
 else if(section==='notifications')content=<NotificationPage/>
 else if(section==='account')content=<Account/>
 else if(entry[3]){const CatalogPage=entry[3];content=<CatalogPage/>}
 else content=<Invoices key={section} mode={section}/>
 return <div className={'portal-shell '+kind}>{open&&<button className="portal-scrim" aria-label="Đóng menu" onClick={()=>setOpen(false)}/>}<aside className={'portal-sidebar '+(open?'open':'')}><Link className="portal-brand" to={'/'+kind}><span><Smile size={25} aria-hidden="true"/></span><div>Dent<strong>Care</strong><small>QUẢN LÝ PHÒNG KHÁM</small></div></Link><p className="portal-nav-label">{kind==='doctor'?'CHĂM SÓC & ĐIỀU TRỊ':'HÓA ĐƠN & THU TIỀN'}</p><nav>{nav.map(([path,label,Icon])=><NavLink key={path} to={'/'+kind+'/'+path} onClick={()=>setOpen(false)}><Icon size={19}/>{label}</NavLink>)}{user.rbac_enabled&&[['/services','Dịch vụ'],['/medicines','Thuốc'],['/staff','Nhân viên'],['/reports','Báo cáo']].filter(([path])=>!(kind==='doctor'&&doctorCatalog.some(([catalogPath])=>path==='/'+catalogPath))&&canVisit(user,path)).map(([path,label])=><Link key={path} to={path}><ArrowRight size={18}/>{label}</Link>)}</nav><div className="portal-sidebar-bottom"><div className="portal-account-summary"><span className="portal-avatar" aria-hidden="true">{getInitials(user.full_name)}</span><div><strong>{user.full_name}</strong><small>{title}</small></div></div>{roles.includes('admin')&&<Link to="/dashboard">Về Admin Panel</Link>}<button onClick={async()=>{await logout();cache.clear()}}><LogOut size={17}/>Đăng xuất</button></div></aside><div className="portal-main"><header className="portal-header"><button className="btn btn-ghost portal-menu" aria-label="Mở menu" onClick={()=>setOpen(!open)}><Menu size={22}/></button><div><p>{roleTitle(user)}</p><h1>{entry[1]}</h1></div><div className="portal-header-right"><Notifications/><div className="portal-account-summary"><div><strong>{user.full_name}</strong><small>{title}</small></div><span className="portal-avatar" aria-hidden="true">{getInitials(user.full_name)}</span></div></div></header><main className="portal-content" key={section}>{kind==='doctor'&&section!=='dashboard'?<DoctorSection entry={entry}>{content}</DoctorSection>:content}</main><footer className="portal-footer">DentCare · Chăm sóc nụ cười, kết nối niềm tin</footer></div></div>
}
