import DateInput from '../DateInput'
import useAuthStore from '../stores/authStore'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { catalogApi, userApi } from '../lib/api'
import { formatDate } from '../lib/utils'

function ScheduleModal({ schedule, doctors, onClose, onSuccess }) {
  const isEdit = !!schedule
  const [mode, setMode] = useState('single')
  const [endDate, setEndDate] = useState('')
  const [weekdays, setWeekdays] = useState([1, 2, 3, 4, 5, 6])
  const [hasBreak, setHasBreak] = useState(false)
  const [breakStart, setBreakStart] = useState('12:00')
  const [breakEnd, setBreakEnd] = useState('13:00')
  const [form, setForm] = useState({
    dentist_id: schedule?.dentist_id || '',
    work_date: schedule?.work_date || '',
    start_time: schedule?.start_time?.slice(0, 5) || '08:00',
    end_time: schedule?.end_time?.slice(0, 5) || '17:00',
    slot_duration_minutes: schedule?.slot_duration_minutes || 30,
    max_patients: schedule?.max_patients || 16,
    is_available: schedule?.is_available !== false,
    notes: schedule?.notes || '',
  })

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => isEdit ? catalogApi.updateSchedule(schedule.id, data) : catalogApi.createScheduleRange({ ...data, date_from: data.work_date, date_to: mode === 'range' ? endDate : data.work_date, weekdays: mode === 'range' ? weekdays : [0,1,2,3,4,5,6], ...(hasBreak ? { break_start: breakStart, break_end: breakEnd } : {}) }),
    onSuccess: (result) => { toast.success(result.data.message || 'Đã lưu lịch làm việc'); onSuccess({ ...form, work_date: isEdit ? form.work_date : result.data.data[0]?.work_date || form.work_date }) },
    onError: (err) => toast.error(err.response?.data?.message || 'Lỗi'),
  })

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isEdit ? 'Sửa lịch làm việc' : 'Thêm lịch làm việc'}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body" style={{ maxHeight: '65vh', overflowY: 'auto' }}>
          {!isEdit && <div className="form-group"><label className="form-label" htmlFor="schedule-mode">Cách phân lịch</label><select id="schedule-mode" className="form-control" value={mode} onChange={e => setMode(e.target.value)}><option value="single">Một ngày cụ thể</option><option value="range">Khoảng ngày và thứ trong tuần</option></select></div>}
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Bác sĩ <span className="required">*</span></label>
              <select id="schedule-doctor" aria-label="Bác sĩ" className="form-control" value={form.dentist_id} onChange={(e) => set('dentist_id', e.target.value)}>
                <option value="">-- Chọn bác sĩ --</option>
                {(doctors || []).map((d) => <option key={d.id} value={d.id}>BS. {d.full_name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">{mode === 'range' ? 'Từ ngày' : 'Ngày làm việc'} <span className="required">*</span></label>
              <DateInput id="schedule-date" aria-label="Ngày bắt đầu" type="date" className="form-control" value={form.work_date} onChange={(e) => set('work_date', e.target.value)} />
            </div>
          </div>
          {!isEdit && mode === 'range' && <>
            <div className="form-group"><label className="form-label" htmlFor="schedule-end-date">Đến ngày (tối đa 366 ngày/lần)</label><DateInput id="schedule-end-date" type="date" min={form.work_date || undefined} className="form-control" value={endDate} onChange={e => setEndDate(e.target.value)} /></div>
            <fieldset className="form-group"><legend className="form-label">Các thứ làm việc</legend><div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{[1,2,3,4,5,6,0].map(day => <label key={day}><input type="checkbox" aria-label={day === 0 ? 'Chủ nhật' : 'Thứ ' + (day + 1)} checked={weekdays.includes(day)} onChange={e => setWeekdays(list => e.target.checked ? [...list, day] : list.filter(d => d !== day))} /> {day === 0 ? 'CN' : 'T' + (day + 1)}</label>)}</div></fieldset>
          </>}
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Giờ bắt đầu</label>
              <input id="schedule-start" type="time" className="form-control" value={form.start_time} onChange={(e) => set('start_time', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Giờ kết thúc</label>
              <input id="schedule-end" type="time" className="form-control" value={form.end_time} onChange={(e) => set('end_time', e.target.value)} />
            </div>
          </div>
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Thời lượng mỗi lượt (phút)</label>
              <input id="schedule-duration" type="number" className="form-control" min={1} max={1440} value={form.slot_duration_minutes} onChange={(e) => set('slot_duration_minutes', Number(e.target.value))} />
            </div>
            <div className="form-group">
              <label className="form-label">Tối đa bệnh nhân trong ca</label>
              <input id="schedule-capacity" type="number" className="form-control" min={1} value={form.max_patients} onChange={(e) => set('max_patients', parseInt(e.target.value))} />
            </div>
          </div>
          {!isEdit && <div className="form-group"><label><input id="schedule-break" type="checkbox" checked={hasBreak} onChange={e => setHasBreak(e.target.checked)} /> Có giờ nghỉ trưa</label>{hasBreak && <div className="form-row cols-2"><label className="form-group">Bắt đầu nghỉ<input id="break-start" type="time" className="form-control" value={breakStart} onChange={e => setBreakStart(e.target.value)} /></label><label className="form-group">Kết thúc nghỉ<input id="break-end" type="time" className="form-control" value={breakEnd} onChange={e => setBreakEnd(e.target.value)} /></label></div>}<p className="form-label">Giờ nghỉ chia mỗi ngày thành hai ca riêng; giới hạn bệnh nhân áp dụng cho từng ca. Mọi ca được lưu cùng lúc; nếu trùng lịch, không ca nào được thêm.</p></div>}
          <div className="form-group"><label className="form-label" htmlFor="schedule-notes">Ghi chú</label><textarea id="schedule-notes" className="form-control" value={form.notes} onChange={e => set('notes', e.target.value)} /></div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
              <input id="schedule-available" type="checkbox" checked={form.is_available} onChange={(e) => set('is_available', e.target.checked)}
                style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
              <span className="form-label" style={{ margin: 0 }}>Bật nhận lịch khám</span>
            </label>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={isPending || !form.dentist_id || !form.work_date || (!isEdit && mode === 'range' && (!endDate || !weekdays.length))} onClick={() => mutate(form)}>
            {isPending ? 'Đang lưu...' : (isEdit ? 'Lưu thay đổi' : 'Tạo lịch')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function SchedulesPage() {
  const canCreate=useAuthStore(s=>s.can('schedules.create','admin','hr_manager')),canDelete=useAuthStore(s=>s.can('schedules.delete','admin','hr_manager')),canListUsers=useAuthStore(s=>s.can('users.view','admin','hr_manager'));
  const canEdit=useAuthStore(s=>s.can('schedules.update','admin','hr_manager'));
  const qc = useQueryClient()
  const today = new Date()
  const [month, setMonth] = useState(String(today.getMonth() + 1).padStart(2, '0'))
  const [year, setYear] = useState(String(today.getFullYear()))
  const [doctorFilter, setDoctorFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editSched, setEditSched] = useState(null)

  const { data: doctors } = useQuery({ queryKey: ['schedule-doctors', canListUsers], staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: true, queryFn: async () => {
    if (!canListUsers) return (await userApi.getDoctors()).data.data
    const first = (await userApi.getAll({ role: 'dentist', is_active: true, limit: 100 })).data
    const pages = await Promise.all(Array.from({ length: Math.max(0, (first.meta?.totalPages || 1) - 1) }, (_, i) => userApi.getAll({ role: 'dentist', is_active: true, limit: 100, page: i + 2 })))
    return [...first.data, ...pages.flatMap(r => r.data.data)]
  } })

  const { data: schedules, isLoading, error, refetch } = useQuery({
    queryKey: ['schedules', month, year, doctorFilter],
    queryFn: () => catalogApi.getSchedules({ month, year, dentist_id: doctorFilter || undefined }).then((r) => r.data.data),
  })

  const handleSuccess = (form) => {
    if (form?.work_date) { setYear(form.work_date.slice(0, 4)); setMonth(form.work_date.slice(5, 7)); setDoctorFilter(String(form.dentist_id)) }
    qc.invalidateQueries({ predicate: query => ["schedules","slots"].includes(query.queryKey[0]) })
    setShowModal(false)
    setEditSched(null)
  }

  const removal = useMutation({ mutationFn: catalogApi.deleteSchedule, onSuccess: () => { toast.success('Đã xóa ca chưa có lịch hẹn'); qc.invalidateQueries({ queryKey: ['schedules'] }); qc.invalidateQueries({ queryKey: ['slots'] }) }, onError: err => toast.error(err.response?.data?.message || 'Không thể xóa ca làm việc') })

  // Generate calendar days
  const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate()
  const firstDay = new Date(parseInt(year), parseInt(month) - 1, 1).getDay()

  const scheduleMap = {}
  ;(schedules || []).forEach((s) => {
    const day = Number(s.work_date.slice(8, 10))
    if (!scheduleMap[day]) scheduleMap[day] = []
    scheduleMap[day].push(s)
  })

  const DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Lịch làm việc bác sĩ</h2>
          <p>Quản lý lịch trực và ca làm việc</p>
        </div>
        {canCreate && <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Thêm lịch làm việc
        </button>}
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div className="filter-bar">
            <select className="form-control" style={{ width: 120 }} value={month} onChange={(e) => setMonth(e.target.value)}>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i+1} value={String(i+1).padStart(2, '0')}>Tháng {i+1}</option>
              ))}
            </select>
            <select className="form-control" style={{ width: 100 }} value={year} onChange={(e) => setYear(e.target.value)}>
              {[...new Set([Number(year), ...Array.from({ length: 7 }, (_, i) => today.getFullYear() - 2 + i)])].sort((a,b)=>a-b).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select className="form-control" style={{ width: 240 }} value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)}>
              <option value="">Tất cả bác sĩ</option>
              {(doctors || []).map((d) => <option key={d.id} value={d.id}>BS. {d.full_name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {error && <div role="alert">Không thể tải lịch làm việc. <button className="btn btn-secondary" onClick={() => refetch()}>Thử lại</button></div>}
      {!isLoading && !error && !schedules?.length && <p className="empty-state">Chưa có lịch làm việc trong tháng đã chọn. Thêm ca để khách hàng có thể đặt khám.</p>}
      {/* Calendar Grid */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            Tháng {month} / {year} — {schedules?.length || 0} lịch làm việc
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--success)' }} />
              Có lịch
            </div>
          </div>
        </div>
        {isLoading ? (
          <div className="loading-overlay"><div className="spinner spinner-lg" /></div>
        ) : (
          <div style={{ padding: 20 }}>
            {/* Calendar header */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 4 }}>
              {DAYS.map((d) => (
                <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', padding: '6px 0', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {d}
                </div>
              ))}
            </div>
            {/* Calendar days */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
              {/* Empty cells */}
              {Array.from({ length: firstDay }, (_, i) => (
                <div key={`empty-${i}`} style={{ minHeight: 80, borderRadius: 8, background: 'rgba(255,255,255,0.01)' }} />
              ))}
              {/* Days */}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1
                const daySchedules = scheduleMap[day] || []
                const isToday = day === today.getDate() && parseInt(month) === today.getMonth() + 1 && parseInt(year) === today.getFullYear()
                return (
                  <div key={day} style={{
                    minHeight: 80, borderRadius: 8,
                    background: isToday ? 'var(--primary-bg)' : daySchedules.length > 0 ? 'rgba(16,185,129,0.05)' : 'rgba(255,255,255,0.02)',
                    border: `1px solid ${isToday ? 'rgba(14,165,233,0.3)' : daySchedules.length > 0 ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.04)'}`,
                    padding: '8px',
                    cursor: daySchedules.length > 0 ? 'pointer' : 'default',
                    transition: 'var(--transition)',
                  }}>
                    <div style={{
                      fontSize: 13, fontWeight: 600, marginBottom: 4,
                      color: isToday ? 'var(--primary)' : daySchedules.length > 0 ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}>{day}</div>
                    {daySchedules.slice(0, 2).map((s) => (
                      <div key={s.id}
                        onClick={canEdit ? () => setEditSched(s) : undefined}
                        style={{
                          fontSize: 10, padding: '2px 5px', borderRadius: 4, marginBottom: 2,
                          background: s.is_available ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.1)',
                          color: s.is_available ? 'var(--success)' : 'var(--danger)',
                          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                          cursor: 'pointer',
                        }}
                        title={`BS. ${s.dentist?.full_name}`}
                      >
                        BS. {s.dentist?.full_name?.split(' ').pop()}
                      </div>
                    ))}
                    {daySchedules.length > 2 && (
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>+{daySchedules.length - 2} more</div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Schedule List */}
      {schedules?.length > 0 && (
        <div className="card" style={{ marginTop: 20 }}>
          <div className="card-header">
            <div className="card-title">Danh sách lịch làm việc</div>
          </div>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bác sĩ</th>
                  <th>Ngày</th>
                  <th>Giờ làm việc</th>
                  <th>Slot</th>
                  <th>Nhận lịch khám</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(schedules || []).map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 500 }}>BS. {s.dentist?.full_name}</td>
                    <td>{formatDate(s.work_date)}</td>
                    <td style={{ color: 'var(--primary-light)' }}>
                      {s.start_time?.slice(0,5)} – {s.end_time?.slice(0,5)}
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.slot_duration_minutes} phút / tối đa {s.max_patients} bệnh nhân</td>
                    <td>
                      <span className={`badge ${s.is_available ? 'badge-success' : 'badge-neutral'}`}>
                        {s.is_available ? 'Có' : 'Không'}
                      </span>
                    </td>
                    <td>
                      {(canEdit||canDelete) && <>{canEdit&&<button className="btn btn-sm btn-secondary" onClick={() => setEditSched(s)}>Sửa</button>} {canDelete&&<button className="btn btn-sm btn-danger" disabled={removal.isPending} onClick={() => { if (window.confirm('Xóa ca làm việc này? Chỉ ca chưa có lịch hẹn mới được xóa.')) removal.mutate(s.id) }}>Xóa</button>}</>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(showModal || editSched) && (
        <ScheduleModal
          schedule={editSched}
          doctors={doctors}
          onClose={() => { setShowModal(false); setEditSched(null) }}
          onSuccess={handleSuccess}
        />
      )}
    </div>
  )
}
