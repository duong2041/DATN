import AppointmentTimeline from '../components/AppointmentTimeline'
import DateInput from '../DateInput'
import { hasPermission, appointmentPermission } from '../lib/permissions'
import { useState } from 'react'
import useAuthStore from '../stores/authStore'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { appointmentApi, patientApi, userApi } from '../lib/api'
import { clinicDate, formatDate, formatTime, appointmentStatusConfig } from '../lib/utils'

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đã xác nhận' },
  { value: 'checked_in', label: 'Đã đến' },
  { value: 'no_show', label: 'Không đến' },
  { value: 'in_progress', label: 'Đang khám' },
  { value: 'completed', label: 'Hoàn thành' },
  { value: 'cancelled', label: 'Đã hủy' },
]

// ===== Create Appointment Modal =====
function CreateAppointmentModal({ onClose, onSuccess }) {
  const [form, setForm] = useState({
    patient_id: '', dentist_id: '', appointment_date: '', start_time: '', specialization_id: '', reason: '', notes: '', type: 'walk_in',
  })


  const { data: patients } = useQuery({ queryKey: ['patients-list'], queryFn: () => patientApi.getAll({ limit: 999 }).then((r) => r.data.data) })
  const { data: doctors } = useQuery({ queryKey: ['doctors-list'], queryFn: () => userApi.getDoctors().then((r) => r.data.data) })

  const { data: slots = [], isFetching: loadingSlots } = useQuery({
    queryKey: ['slots', form.dentist_id, form.appointment_date],
    queryFn: () => appointmentApi.getAvailableSlots({ dentist_id: form.dentist_id, date: form.appointment_date }).then((r) => r.data.data),
    enabled: !!(form.dentist_id && form.appointment_date),

  })

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => appointmentApi.create(data),
    onSuccess: () => { toast.success('Tạo lịch hẹn thành công!'); onSuccess() },
    onError: (err) => toast.error(err.response?.data?.message || 'Lỗi tạo lịch hẹn'),
  })

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val, ...(['dentist_id', 'appointment_date'].includes(key) ? { start_time: '' } : {}) }))

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Tạo lịch hẹn mới</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Bệnh nhân <span className="required">*</span></label>
              <select className="form-control" value={form.patient_id} onChange={(e) => set('patient_id', e.target.value)}>
                <option value="">-- Chọn bệnh nhân --</option>
                {patients?.map((p) => <option key={p.id} value={p.id}>{p.full_name} - {p.phone}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Bác sĩ <span className="required">*</span></label>
              <select className="form-control" value={form.dentist_id} onChange={(e) => set('dentist_id', e.target.value)}>
                <option value="">-- Chọn bác sĩ --</option>
                {doctors?.map((d) => <option key={d.id} value={d.id}>BS. {d.full_name}</option>)}
              </select>
            </div>
          </div>
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Ngày khám <span className="required">*</span></label>
              <DateInput type="date" className="form-control" value={form.appointment_date}
                min={clinicDate()}
                onChange={(e) => set('appointment_date', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Giờ khám <span className="required">*</span></label>
              <select className="form-control" value={form.start_time} onChange={(e) => set('start_time', e.target.value)}
                disabled={loadingSlots || !form.dentist_id || !form.appointment_date}>
                <option value="">-- Chọn giờ --</option>
                {slots.filter((s) => s.is_available).map((s) => (
                  <option key={s.time_full} value={s.time_full}>{s.time}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Lý do khám</label>
              <input type="text" className="form-control" placeholder="Nhập lý do khám..." value={form.reason} onChange={(e) => set('reason', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Loại lịch hẹn</label>
              <select className="form-control" value={form.type} onChange={(e) => set('type', e.target.value)}>
                <option value="walk_in">Trực tiếp</option>
                <option value="online">Online</option>
                <option value="phone">Điện thoại</option>
                <option value="emergency">Cấp cứu (tiếp nhận trực tiếp)</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Ghi chú</label>
            <textarea className="form-control" rows={3} placeholder="Ghi chú thêm..." value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={isPending || !form.patient_id || !form.dentist_id || !form.appointment_date || !form.start_time}
            onClick={() => mutate({ ...form, specialization_id: form.specialization_id || null, type: form.type === 'emergency' ? 'walk_in' : form.type, reason: form.type === 'emergency' ? `[Cấp cứu] ${form.reason}` : form.reason })}>
            {isPending ? <><div className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Đang tạo...</> : 'Tạo lịch hẹn'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ===== Status Update Modal =====
function StatusModal({ appointment, initialStatus, onClose, onSuccess }) {
  const user=useAuthStore(s=>s.user)
  const [status, setStatus] = useState(initialStatus || appointment.status)
  const [cancelReason, setCancelReason] = useState('')
  const nextStatuses = { pending: ['confirmed','cancelled','no_show',...(appointment.type==='walk_in'?['checked_in']:[])], confirmed: ['checked_in','cancelled','no_show'] }[appointment.status] || []

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => appointmentApi.updateStatus(appointment.id, data),
    onSuccess: () => { toast.success('Cập nhật trạng thái thành công'); onSuccess() },
    onError: (err) => toast.error(err.response?.data?.message || 'Lỗi cập nhật'),
  })

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Cập nhật trạng thái</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <p style={{ marginBottom: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
            Lịch hẹn: <strong style={{ color: 'var(--text-primary)' }}>{appointment.patient?.full_name}</strong>
            {' '} - {formatDate(appointment.appointment_date)} {formatTime(appointment.start_time)}
          </p>
          <div className="form-group">
            <label className="form-label">Trạng thái mới</label>
            <select className="form-control" value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUS_OPTIONS.filter((s) => s.value && (s.value===appointment.status||(nextStatuses.includes(s.value)&&hasPermission(user,appointmentPermission(s.value))))).map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          <AppointmentTimeline events={appointment.timeline}/>
          {status === 'cancelled' && (
            <div className="form-group">
              <label className="form-label">Lý do hủy</label>
              <textarea className="form-control" rows={3} placeholder="Nhập lý do hủy..."
                value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={isPending||status===appointment.status||!hasPermission(user,appointmentPermission(status))}
            onClick={() => mutate({ status, cancel_reason: cancelReason })}>
            {isPending ? 'Đang lưu...' : status==='checked_in'?'Đã đến':status==='confirmed'?'Xác nhận lịch':'Cập nhật'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ===== Main Page =====
export default function AppointmentsPage() {
  const user = useAuthStore(s => s.user)
  const canCreate = hasPermission(user, 'appointments.create', 'admin', 'receptionist')
  const canUpdate = ['update','confirm','check_in','cancel'].some(action => hasPermission(user, 'appointments.'+action, 'admin','receptionist','dentist'))
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({ status: '', date: '', search: '' })
  const [showCreate, setShowCreate] = useState(false)
  const [editStatus, setEditStatus] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['appointments', page, filters],
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 5000,
    queryFn: () => appointmentApi.getAll({
      page, limit: 15, sort: 'newest', timeline: 1,
      status: filters.status || undefined,
      date: filters.date || undefined,
    }).then((r) => r.data),
  })

  const appointments = data?.data || []
  const meta = data?.meta || {}

  const handleSuccess = () => {
    qc.invalidateQueries({ predicate: query => ["appointments","slots","today-appointments","dashboard","appointment-stats","apt-stats-all","top-doctors","top-docs"].includes(query.queryKey[0]) })
    setShowCreate(false)
    setEditStatus(null)
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Quản lý lịch hẹn</h2>
          <p>Xem và quản lý tất cả lịch hẹn khám</p>
        </div>
        <button id="create-appointment-btn" disabled={!canCreate} className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Tạo lịch hẹn
        </button>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div className="filter-bar">
            <select className="form-control" style={{ width: 200 }}
              value={filters.status} onChange={(e) => { setPage(1); setFilters((f) => ({ ...f, status: e.target.value })) }}>
              {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <DateInput type="date" className="form-control" style={{ width: 180 }}
              value={filters.date} onChange={(e) => { setPage(1); setFilters((f) => ({ ...f, date: e.target.value })) }} />
            <button className="btn btn-secondary" onClick={() => setFilters({ status: '', date: '', search: '' })}>
              Xóa bộ lọc
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-wrapper">
          {isLoading ? (
            <div className="loading-overlay"><div className="spinner spinner-lg" /></div>
          ) : appointments.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
              <p>Không tìm thấy lịch hẹn nào</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mã LH</th>
                  <th>Bệnh nhân</th>
                  <th>Bác sĩ</th>
                  <th>Ngày - Giờ</th>
                  <th>Lý do</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((apt) => {
                  const cfg = appointmentStatusConfig[apt.status] || { label: apt.status, class: 'badge-neutral' }
                  return (
                    <tr key={apt.id}>
                      <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-muted)' }}>{apt.appointment_code}</td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{apt.patient?.full_name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{apt.patient?.phone}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: 13 }}>BS. {apt.dentist?.full_name}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{formatDate(apt.appointment_date)}</div>
                        <div style={{ fontSize: 12, color: 'var(--primary-light)', fontWeight: 600 }}>{formatTime(apt.start_time)}</div>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', maxWidth: 160 }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {apt.reason || '—'}
                        </div>
                      </td>
                      <td><span className={`badge ${cfg.class}`}>{cfg.label}</span>{apt.visit_status==='awaiting_payment'&&<div>Chờ thanh toán</div>}{apt.visit_status==='completed'&&<div>Đã hoàn tất thanh toán</div>}</td>
                      <td>
                        <button className="btn btn-sm btn-secondary" disabled={!canUpdate} onClick={() => setEditStatus({ appointment: apt })}>
                          Cập nhật
                        </button>
                        {(apt.status==='confirmed'||(apt.status==='pending'&&apt.type==='walk_in'))&&hasPermission(user,'appointments.check_in')&&<button className="btn btn-sm btn-primary" onClick={()=>setEditStatus({appointment:apt,initialStatus:'checked_in'})}>Đã đến</button>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
            <div className="pagination">
              <div className="pagination-info">
                Hiển thị {((page-1)*15)+1}–{Math.min(page*15, meta.total)} / {meta.total} lịch hẹn
              </div>
              <div className="pagination-controls">
                <button className="page-btn" disabled={page === 1} onClick={() => setPage(1)}>«</button>
                <button className="page-btn" disabled={page === 1} onClick={() => setPage(p => p-1)}>‹</button>
                {Array.from({ length: Math.min(5, meta.totalPages) }, (_, i) => {
                  const p = Math.max(1, Math.min(page - 2 + i, meta.totalPages - 4 + i))
                  return <button key={p} className={`page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>
                })}
                <button className="page-btn" disabled={page === meta.totalPages} onClick={() => setPage(p => p+1)}>›</button>
                <button className="page-btn" disabled={page === meta.totalPages} onClick={() => setPage(meta.totalPages)}>»</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {showCreate && <CreateAppointmentModal onClose={() => setShowCreate(false)} onSuccess={handleSuccess} />}
      {editStatus && <StatusModal appointment={editStatus.appointment} initialStatus={editStatus.initialStatus} onClose={() => setEditStatus(null)} onSuccess={handleSuccess} />}
    </div>
  )
}
