import '../components/account-search.css'
import DateInput from '../DateInput'
import { Link } from 'react-router-dom'
import DoctorProfileModal from '../components/DoctorProfileModal'
import useAuthStore from '../stores/authStore'
import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { userApi, catalogApi } from '../lib/api'
import { getInitials } from '../lib/utils'

const ROLES = [
  { value: 'admin', label: 'Quản trị viên' },
  { value: 'owner', label: 'Chủ phòng khám' },
  { value: 'hr_manager', label: 'Quản lý nhân sự' },
  { value: 'clinic_manager', label: 'Quản lý phòng khám' },
  { value: 'dentist', label: 'Bác sĩ RHM' },
  { value: 'nurse', label: 'Y tá / Phụ tá' },
  { value: 'receptionist', label: 'Lễ tân' },
  { value: 'cashier', label: 'Thu ngân' },
]

const ROLE_COLORS = {
  admin: '#6366f1', owner: '#8b5cf6', dentist: '#0ea5e9',
  nurse: '#06b6d4', receptionist: '#10b981', cashier: '#f59e0b', hr_manager: '#ec4899',
}

function StaffModal({ staff, onClose, onSuccess }) {
  const isEdit = !!staff
  const rbacEnabled = useAuthStore(s => s.user?.rbac_enabled)
  const isAdmin=useAuthStore(s=>s.hasRole('admin'));
  const customer=!!staff?.roles?.length&&staff.roles.every(r=>['customer','patient'].includes(r.name.toLowerCase()));
  const [form, setForm] = useState({
    full_name: staff?.full_name || '',
    email: staff?.email || '',
    phone: staff?.phone || '',
    password: '',
    gender: staff?.gender || 'male',
    date_of_birth: staff?.date_of_birth || '',
    address: staff?.address || '',
    role: staff?.roles?.[0]?.name || 'dentist',
    specialization_id: staff?.staffProfile?.specialization_id || '',
    employee_code: staff?.staffProfile?.employee_code || '',
    qualification: staff?.staffProfile?.qualification || '',
    experience_years: staff?.staffProfile?.experience_years || 0,
    bio: staff?.staffProfile?.bio || '',
    consultation_fee: staff?.staffProfile?.consultation_fee || '',
    hire_date: staff?.staffProfile?.hire_date || '',
  })

  const { data: specs } = useQuery({ queryKey: ['specializations'], enabled: !customer, queryFn: () => catalogApi.getSpecializations().then((r) => r.data.data) })

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => { const payload=customer?Object.fromEntries(['full_name','phone','gender','date_of_birth','address'].map(key=>[key,data[key]])):{...data};if(!payload.employee_code)delete payload.employee_code;return isEdit ? userApi.update(staff.id,payload) : userApi.create(payload) },
    onSuccess: () => { toast.success(isEdit ? 'Cập nhật thành công!' : 'Tạo tài khoản thành công!'); onSuccess() },
    onError: (err) => toast.error(err.response?.data?.message || 'Lỗi xảy ra'),
  })

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }))
  const isDentist = ['dentist', 'nurse'].includes(form.role)

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-xl" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{customer?'Chỉnh sửa tài khoản khách hàng':isEdit ? 'Chỉnh sửa nhân viên' : 'Thêm nhân viên mới'}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <h4 style={{ marginBottom: 16, fontSize: 13, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Thông tin cơ bản</h4>
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Họ tên <span className="required">*</span></label>
              <input className="form-control" placeholder="Nguyễn Văn A" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Email <span className="required">*</span></label>
              <input type="email" className="form-control" placeholder="email@dentcare.vn" value={form.email} onChange={(e) => set('email', e.target.value)} disabled={isEdit} />
            </div>
          </div>
          <div className="form-row cols-3">
            <div className="form-group">
              <label className="form-label">Số điện thoại</label>
              <input className="form-control" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Giới tính</label>
              <select className="form-control" value={form.gender} onChange={(e) => set('gender', e.target.value)}>
                <option value="male">Nam</option><option value="female">Nữ</option><option value="other">Khác</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Ngày sinh</label>
              <DateInput type="date" className="form-control" value={form.date_of_birth} onChange={(e) => set('date_of_birth', e.target.value)} />
            </div>
          </div>
          <div className="form-row cols-2">
            {!isEdit && (
              <div className="form-group">
                <label className="form-label">Mật khẩu <span className="required">*</span></label>
                <input type="password" className="form-control" placeholder="Tối thiểu 6 ký tự" value={form.password} onChange={(e) => set('password', e.target.value)} />
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Vai trò <span className="required">*</span></label>
              <select className="form-control" value={form.role} onChange={(e) => set('role', e.target.value)} disabled={isEdit}>
                {[...ROLES.filter(r=>isAdmin||(!isEdit&&rbacEnabled ? r.value==='dentist' : !['admin','owner','hr_manager'].includes(r.value))),...(customer?[{value:form.role,label:'Khách hàng'}]:[])].map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
          </div>

          {!customer && <>
          {/* Staff profile */}
          <div className="divider" />
          <h4 style={{ marginBottom: 16, fontSize: 13, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Thông tin nhân sự</h4>
          <div className="form-row cols-3">
            <div className="form-group">
              <label className="form-label">Mã nhân viên</label>
              <input className="form-control" placeholder="BS001..." value={form.employee_code} onChange={(e) => set('employee_code', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Ngày vào làm</label>
              <DateInput type="date" className="form-control" value={form.hire_date} onChange={(e) => set('hire_date', e.target.value)} />
            </div>
            {isDentist && (
              <div className="form-group">
                <label className="form-label">Chuyên khoa</label>
                <select className="form-control" value={form.specialization_id} onChange={(e) => set('specialization_id', e.target.value)}>
                  <option value="">-- Chọn chuyên khoa --</option>
                  {specs?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}
          </div>
          {isDentist && (
            <>
              <div className="form-row cols-2">
                <div className="form-group">
                  <label className="form-label">Bằng cấp / Chứng chỉ</label>
                  <input className="form-control" placeholder="Thạc sĩ Răng Hàm Mặt..." value={form.qualification} onChange={(e) => set('qualification', e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Số năm kinh nghiệm</label>
                  <input type="number" className="form-control" min={0} value={form.experience_years} onChange={(e) => set('experience_years', parseInt(e.target.value) || 0)} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Giới thiệu bản thân</label>
                <textarea className="form-control" rows={3} placeholder="Mô tả kinh nghiệm, chuyên môn..." value={form.bio} onChange={(e) => set('bio', e.target.value)} />
              </div>
            </>
          )}
          </>}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={isPending || !form.full_name || (!isEdit && !form.password)}
            onClick={() => mutate(form)}>
            {isPending ? 'Đang lưu...' : (isEdit ? 'Lưu thay đổi' : 'Tạo tài khoản')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function StaffPage({accountType='staff'}) {
  const customers=accountType==='customer';
  const isAdmin=useAuthStore(s=>s.hasRole('admin'));
  const [profileDoctor,setProfileDoctor]=useState(null);
  const currentUserId=useAuthStore(s=>s.user?.id);
  const [deleteAccount,setDeleteAccount]=useState(null);
  const canCreate=useAuthStore(s=>s.hasRole('admin')||(s.hasRole('hr_manager')&&s.can('users.create','hr_manager')));
  const canManageProfile=useAuthStore(s=>s.can('doctor_profiles.view','admin'));
  const canDeactivate=useAuthStore(s=>s.can('users.deactivate','admin'));
  const canEdit=useAuthStore(s=>s.can('users.update','admin','hr_manager'));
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
  const [roleFilter, setRoleFilter] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [editStaff, setEditStaff] = useState(null)

  const { data, isLoading, isError, refetch } = useQuery({
    placeholderData: keepPreviousData,
    queryKey: ['staff', accountType, page, submittedSearch, roleFilter],
    queryFn: () => userApi.getAll({ account_type: accountType, page, limit: 15, search: submittedSearch || undefined, role: roleFilter || undefined }).then((r) => r.data),
  })

  const { mutate: toggleActive, isPending:changingStatus } = useMutation({
    mutationFn: ({ id, is_active }) => userApi.update(id, { is_active }),
    onError:e=>toast.error(e.response?.data?.message||'Không thể cập nhật trạng thái'),
    onSuccess: () => { toast.success('Đã cập nhật trạng thái'); qc.invalidateQueries({ predicate: query => ["staff","doctors-list","doctors-all","schedule-doctors"].includes(query.queryKey[0]) }) },
  })

  const { mutate: removeAccount, isPending: deletingAccount } = useMutation({
    mutationFn: id => userApi.delete(id),
    onError: e => toast.error(e.response?.data?.message || 'Không thể xóa tài khoản'),
    onSuccess: () => {
      toast.success('Đã vô hiệu hóa tài khoản; hồ sơ liên quan được giữ nguyên');
      setDeleteAccount(null);
      qc.invalidateQueries({ predicate: query => ['staff','doctors-list','doctors-all','schedule-doctors'].includes(query.queryKey[0]) });
    },
  })
  const users = data?.data || []
  const meta = data?.meta || {}

  const handleSuccess = () => { qc.invalidateQueries({ predicate: query => ["staff","doctors-list","doctors-all","schedule-doctors"].includes(query.queryKey[0]) }); setShowCreate(false); setEditStaff(null) }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h2>{customers?'Tài khoản khách hàng':'Tài khoản nhân viên'}</h2>
          <p>{customers?'Tài khoản đăng nhập Website và ứng dụng bệnh nhân':'Tài khoản và hồ sơ nhân sự phòng khám'} ({meta.total || 0})</p>
        </div>
        {!customers && canCreate && <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Thêm nhân viên
        </button>}
      </div>

      <nav aria-label="Nhóm tài khoản" className="filter-bar" style={{marginBottom:20}}><Link className={'btn '+(!customers?'btn-primary':'btn-secondary')} aria-current={!customers?'page':undefined} to="/staff">Tài khoản nhân viên</Link><Link className={'btn '+(customers?'btn-primary':'btn-secondary')} aria-current={customers?'page':undefined} to="/customer-accounts">Tài khoản khách hàng</Link></nav>
      {/* Filter */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div className="filter-bar" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="account-search">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="search" aria-label="Tìm tài khoản" placeholder="Tìm theo tên, email hoặc số điện thoại" value={search}
                onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="form-control" style={{ width: 200 }} value={roleFilter} onChange={(e) => {setRoleFilter(e.target.value);setPage(1)}}>
              <option value="">Tất cả vai trò</option>
              {(customers?[{value:"customer",label:"Khách hàng"},{value:"patient",label:"Bệnh nhân"}]:ROLES).map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-wrapper">
          {isLoading ? (
            <div className="loading-overlay"><div className="spinner spinner-lg" /></div>
          ) : isError ? (<div role="alert" className="card-body">Không tải được danh sách người dùng. <button className="btn btn-secondary" onClick={()=>refetch()}>Thử lại</button></div>) : users.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
              </div>
              <p>{customers?'Không tìm thấy tài khoản khách hàng':'Không tìm thấy tài khoản nhân viên'}</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>{customers?'Khách hàng':'Nhân viên'}</th>
                  <th>Vai trò</th>
                  <th>SĐT</th>
                  {!customers&&<><th>Chuyên khoa</th><th>Mã NV</th></>}
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const role = (!customers&&u.roles?.find(r=>!['customer','patient'].includes(r.name.toLowerCase())))||u.roles?.[0]
                  const roleColor = ROLE_COLORS[role?.name] || (customers?'#0d9488':'#64748b')
                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div aria-hidden="true" style={{ display: 'grid', placeItems: 'center', flex: '0 0 36px', width: 36, height: 36, borderRadius: '50%', fontSize: 13, fontWeight: 700, lineHeight: 1, background: `${roleColor}1A`, color: `color-mix(in srgb, ${roleColor} 55%, #0f172a)` }}>
                            {getInitials(u.full_name)}
                          </div>
                          <div>
                            <div style={{ fontWeight: 500 }}>{u.full_name}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        {role && (
                          <span className="badge" style={{ background: `${roleColor}15`, color: roleColor }}>
                            {role.display_name}
                          </span>
                        )}
                      </td>
                      <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{u.phone || '—'}</td>
                      {!customers&&<><td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {u.staffProfile?.specialization?.name || '—'}
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-muted)' }}>
                        {u.staffProfile?.employee_code || '—'}
                      </td></>}
                      <td>
                        <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                          {u.is_active ? 'Hoạt động' : 'Khóa'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {canManageProfile && u.roles?.some(r=>r.name==='dentist') && <button className="btn btn-sm btn-secondary" onClick={()=>setProfileDoctor(u)}>Hồ sơ website</button>}
                          {canEdit && <button className="btn btn-sm btn-secondary" onClick={() => setEditStaff(u)}>Sửa</button>}
                          {isAdmin && canDeactivate && <button className="btn btn-sm btn-danger" disabled={deletingAccount || changingStatus || String(u.id)===String(currentUserId) || !u.is_active} title={String(u.id)===String(currentUserId)?'Không thể xóa tài khoản đang đăng nhập':!u.is_active?'Tài khoản đã vô hiệu hóa':'Xóa mềm tài khoản, giữ nguyên hồ sơ'} onClick={()=>setDeleteAccount(u)}>Xóa</button>}
                          {canDeactivate && <button
                            className={`btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-success'}`}
                            disabled={changingStatus}
                            onClick={() => toggleActive({ id: u.id, is_active: !u.is_active })}
                          >
                            {u.is_active ? 'Khóa' : 'Mở'}
                          </button>}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
        {meta.totalPages > 1 && (
          <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
            <div className="pagination">
              <div className="pagination-info">Hiển thị {((page-1)*15)+1}–{Math.min(page*15, meta.total)} / {meta.total}</div>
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

      {deleteAccount && <div className="modal-overlay"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-account-title"><div className="modal-header"><h3 id="delete-account-title">Xóa tài khoản?</h3></div><div className="modal-body"><p>Bạn muốn xóa tài khoản <strong>{deleteAccount.full_name}</strong> ({deleteAccount.email})?</p><p>Thao tác này vô hiệu hóa đăng nhập. Tài khoản vẫn xuất hiện với trạng thái Khóa; bệnh án, lịch hẹn và hóa đơn được giữ nguyên. Có thể dùng nút Mở để khôi phục.</p></div><div className="modal-footer"><button autoFocus className="btn btn-secondary" disabled={deletingAccount} onClick={()=>setDeleteAccount(null)}>Hủy</button><button className="btn btn-danger" disabled={deletingAccount} onClick={()=>removeAccount(deleteAccount.id)}>{deletingAccount?'Đang xử lý...':'Xác nhận xóa'}</button></div></div></div>}
      {profileDoctor && <DoctorProfileModal doctor={profileDoctor} onClose={()=>setProfileDoctor(null)} onSuccess={()=>{handleSuccess();setProfileDoctor(null)}}/>}
      {showCreate && <StaffModal onClose={() => setShowCreate(false)} onSuccess={handleSuccess} />}
      {editStaff && <StaffModal staff={editStaff} onClose={() => setEditStaff(null)} onSuccess={handleSuccess} />}
    </div>
  )
}
