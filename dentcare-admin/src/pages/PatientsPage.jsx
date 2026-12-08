import './patients.css'
import '../components/account-search.css'
import DateInput from '../DateInput'
import useAuthStore from '../stores/authStore'
import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { patientApi } from '../lib/api'
import { formatDate, genderLabel, getInitials } from '../lib/utils'

const BLOOD_TYPES = ['A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

function PatientModal({ patient, onClose, onSuccess }) {
  const isEdit = !!patient
  const [form, setForm] = useState({
    full_name: patient?.full_name || '',
    phone: patient?.phone || '',
    email: patient?.email || '',
    date_of_birth: patient?.date_of_birth || '',
    gender: patient?.gender || 'other',
    address: patient?.address || '',
    blood_type: patient?.blood_type || '',
    allergies: patient?.allergies || '',
    medical_notes: patient?.medical_notes || '',
    emergency_contact_name: patient?.emergency_contact_name || '',
    emergency_contact_phone: patient?.emergency_contact_phone || '',
  })

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => isEdit ? patientApi.update(patient.id, data) : patientApi.create(data),
    onSuccess: () => { toast.success(isEdit ? 'Cập nhật thành công!' : 'Tạo hồ sơ thành công!'); onSuccess() },
    onError: (err) => toast.error(err.response?.data?.message || 'Lỗi xảy ra'),
  })

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }))

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isEdit ? 'Chỉnh sửa bệnh nhân' : 'Thêm bệnh nhân mới'}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Họ tên <span className="required">*</span></label>
              <input className="form-control" placeholder="Nguyễn Văn A" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Số điện thoại</label>
              <input className="form-control" placeholder="09xxxxxxxx" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </div>
          </div>
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Email</label>
              <input type="email" className="form-control" placeholder="email@example.com" value={form.email} onChange={(e) => set('email', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Ngày sinh</label>
              <DateInput type="date" className="form-control" value={form.date_of_birth} onChange={(e) => set('date_of_birth', e.target.value)} />
            </div>
          </div>
          <div className="form-row cols-3">
            <div className="form-group">
              <label className="form-label">Giới tính</label>
              <select className="form-control" value={form.gender} onChange={(e) => set('gender', e.target.value)}>
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
                <option value="other">Khác</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Nhóm máu</label>
              <select className="form-control" value={form.blood_type} onChange={(e) => set('blood_type', e.target.value)}>
                <option value="">-- Chưa biết --</option>
                {BLOOD_TYPES.map((bt) => <option key={bt} value={bt}>{bt}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Địa chỉ</label>
              <input className="form-control" placeholder="Địa chỉ..." value={form.address} onChange={(e) => set('address', e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Dị ứng</label>
            <input className="form-control" placeholder="Các loại thuốc, thực phẩm dị ứng..." value={form.allergies} onChange={(e) => set('allergies', e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Ghi chú y tế</label>
            <textarea className="form-control" rows={3} placeholder="Tiền sử bệnh, ghi chú quan trọng..." value={form.medical_notes} onChange={(e) => set('medical_notes', e.target.value)} />
          </div>
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Người liên hệ khẩn cấp</label>
              <input className="form-control" placeholder="Họ tên..." value={form.emergency_contact_name} onChange={(e) => set('emergency_contact_name', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">SĐT khẩn cấp</label>
              <input className="form-control" placeholder="Số điện thoại..." value={form.emergency_contact_phone} onChange={(e) => set('emergency_contact_phone', e.target.value)} />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={isPending || !form.full_name || !form.phone} onClick={() => mutate(form)}>
            {isPending ? 'Đang lưu...' : (isEdit ? 'Lưu thay đổi' : 'Tạo hồ sơ')}
          </button>
        </div>
      </div>
    </div>
  )
}

function PatientDetailModal({ patientId, onClose }) {
  const { data: patient, isLoading } = useQuery({
    queryKey: ['patient', patientId],
    queryFn: () => patientApi.getById(patientId).then((r) => r.data.data),
    enabled: !!patientId,
  })

  if (isLoading) return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="loading-overlay"><div className="spinner spinner-lg" /></div>
      </div>
    </div>
  )

  if (!patient) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-xl" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Hồ sơ bệnh nhân</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {/* Patient Info */}
          <div style={{ display: 'flex', gap: 20, marginBottom: 24 }}>
            <div className="patient-avatar patient-avatar-large" aria-hidden="true">
              {getInitials(patient.full_name)}
            </div>
            <div style={{ flex: 1 }}>
              <h3 style={{ marginBottom: 4 }}>{patient.full_name}</h3>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <span className="badge badge-primary" style={{ fontSize: 11 }}>{patient.patient_code}</span>
                {patient.blood_type && <span className="badge badge-danger" style={{ fontSize: 11 }}>Nhóm máu: {patient.blood_type}</span>}
                <span className="badge badge-neutral" style={{ fontSize: 11 }}>{genderLabel[patient.gender] || patient.gender}</span>
              </div>
              <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px 20px' }}>
                {patient.phone && <div className="info-row"><span className="info-label">📞 SĐT:</span><span className="info-value">{patient.phone}</span></div>}
                {patient.email && <div className="info-row"><span className="info-label">📧 Email:</span><span className="info-value">{patient.email}</span></div>}
                {patient.date_of_birth && <div className="info-row"><span className="info-label">🎂 Ngày sinh:</span><span className="info-value">{formatDate(patient.date_of_birth)}</span></div>}
                {patient.address && <div className="info-row"><span className="info-label">📍 Địa chỉ:</span><span className="info-value">{patient.address}</span></div>}
              </div>
            </div>
          </div>

          {patient.allergies && (
            <div style={{ background: 'var(--warning-bg)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
              <strong style={{ color: 'var(--warning)', fontSize: 13 }}>⚠️ Dị ứng:</strong>
              <span style={{ color: 'var(--text-secondary)', marginLeft: 8, fontSize: 13 }}>{patient.allergies}</span>
            </div>
          )}

          {/* Recent Appointments */}
          {patient.appointments?.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <h4 style={{ marginBottom: 12, fontSize: 14 }}>Lịch hẹn gần đây</h4>
              <table className="data-table">
                <thead><tr><th>Ngày</th><th>Bác sĩ</th><th>Trạng thái</th></tr></thead>
                <tbody>
                  {patient.appointments.slice(0, 5).map((apt) => {
                    const cfg = { pending:'badge-warning', confirmed:'badge-info', completed:'badge-success', cancelled:'badge-danger' }[apt.status] || 'badge-neutral'
                    return (
                      <tr key={apt.id}>
                        <td>{formatDate(apt.appointment_date)}</td>
                        <td>{apt.dentist?.full_name}</td>
                        <td><span className={`badge ${cfg}`}>{apt.status}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  )
}

export default function PatientsPage() {
  const canCreate=useAuthStore(s=>s.can('patients.create','admin','receptionist')); const canEdit=useAuthStore(s=>s.can('patients.update','admin','receptionist','dentist')); const canDetail=useAuthStore(s=>s.can('patients.view','admin','receptionist','dentist','nurse'));
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [submittedSearch, setSubmittedSearch] = useState('')

  useEffect(() => {
    const term = search.trim()
    if (term === submittedSearch) return
    const timeout = setTimeout(() => {
      setSubmittedSearch(term)
      setPage(1)
    }, 300)
    return () => clearTimeout(timeout)
  }, [search, submittedSearch])
  const [showCreate, setShowCreate] = useState(false)
  const [editPatient, setEditPatient] = useState(null)
  const [detailId, setDetailId] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['patients', page, submittedSearch],
    queryFn: () => patientApi.getAll({ page, limit: 15, search: submittedSearch || undefined }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })

  const patients = data?.data || []
  const meta = data?.meta || {}

  const handleSuccess = () => {
    qc.invalidateQueries({ predicate: query => ["patients","patient","patients-list","patients-list-select","dashboard"].includes(query.queryKey[0]) })
    setShowCreate(false)
    setEditPatient(null)
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Bệnh nhân</h2>
          <p>Quản lý hồ sơ bệnh nhân ({meta.total || 0} hồ sơ)</p>
        </div>
        {canCreate && <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Thêm bệnh nhân
        </button>}
      </div>

      {/* Search */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div className="account-search">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="search" aria-label="Tìm bệnh nhân" placeholder="Tìm theo tên, SĐT hoặc mã bệnh nhân" value={search}
              onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-wrapper">
          {isLoading ? (
            <div className="loading-overlay"><div className="spinner spinner-lg" /></div>
          ) : patients.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              </div>
              <p>Không tìm thấy bệnh nhân nào</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bệnh nhân</th>
                  <th>Mã BN</th>
                  <th>SĐT</th>
                  <th>Ngày sinh</th>
                  <th>Giới tính</th>
                  <th>Nhóm máu</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((pt) => (
                  <tr key={pt.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="patient-avatar" aria-hidden="true">
                          {getInitials(pt.full_name)}
                        </div>
                        <div>
                          <div style={{ fontWeight: 500 }}>{pt.full_name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{pt.email}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-muted)' }}>{pt.patient_code}</td>
                    <td>{pt.phone || '—'}</td>
                    <td>{formatDate(pt.date_of_birth)}</td>
                    <td>{genderLabel[pt.gender] || '—'}</td>
                    <td>{pt.blood_type ? <span className="badge badge-danger">{pt.blood_type}</span> : '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {canDetail && <button className="btn btn-sm btn-secondary" onClick={() => setDetailId(pt.id)}>Xem</button>}
                        {canEdit && <button className="btn btn-sm btn-secondary" onClick={() => setEditPatient(pt)}>Sửa</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {meta.totalPages > 1 && (
          <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
            <div className="pagination">
              <div className="pagination-info">
                Hiển thị {((page-1)*15)+1}–{Math.min(page*15, meta.total)} / {meta.total}
              </div>
              <div className="pagination-controls">
                <button className="page-btn" disabled={page === 1} onClick={() => setPage(p => p-1)}>‹</button>
                {Array.from({ length: Math.min(5, meta.totalPages) }, (_, i) => i + 1).map((p) => (
                  <button key={p} className={`page-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>
                ))}
                <button className="page-btn" disabled={page === meta.totalPages} onClick={() => setPage(p => p+1)}>›</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {showCreate && <PatientModal onClose={() => setShowCreate(false)} onSuccess={handleSuccess} />}
      {editPatient && <PatientModal patient={editPatient} onClose={() => setEditPatient(null)} onSuccess={handleSuccess} />}
      {detailId && <PatientDetailModal patientId={detailId} onClose={() => setDetailId(null)} />}
    </div>
  )
}
