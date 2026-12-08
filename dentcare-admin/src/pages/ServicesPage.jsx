import { hasPermission } from '../lib/permissions'
import useAuthStore from '../stores/authStore'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { catalogApi } from '../lib/api'
import { formatCurrency } from '../lib/utils'

// ===== Service Modal =====
function ServiceModal({ service, specs, onClose, onSuccess }) {
  const isEdit = !!service
  const [form, setForm] = useState({
    name: service?.name || '',
    description: service?.description || '',
    price: service?.price || '',
    duration_minutes: service?.duration_minutes || 30,
    specialization_id: service?.specialization_id || '',
    warranty_months: service?.warranty_months || '',
  })

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => { const payload = { ...data, specialization_id: data.specialization_id || null, warranty_months: data.warranty_months === '' ? 0 : Number(data.warranty_months) }; return isEdit ? catalogApi.updateService(service.id, payload) : catalogApi.createService(payload) },
    onSuccess: () => { toast.success(isEdit ? 'Cập nhật dịch vụ thành công!' : 'Thêm dịch vụ thành công!'); onSuccess() },
    onError: (err) => toast.error(err.response?.data?.message || 'Lỗi'),
  })

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }))

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isEdit ? 'Chỉnh sửa dịch vụ' : 'Thêm dịch vụ mới'}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Tên dịch vụ <span className="required">*</span></label>
            <input className="form-control" placeholder="VD: Khám răng tổng quát" value={form.name} onChange={(e) => set('name', e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Mô tả</label>
            <textarea className="form-control" rows={2} placeholder="Mô tả dịch vụ..." value={form.description} onChange={(e) => set('description', e.target.value)} />
          </div>
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Giá (₫) <span className="required">*</span></label>
              <input type="number" className="form-control" min={0} placeholder="100000" value={form.price} onChange={(e) => set('price', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Thời gian (phút)</label>
              <input type="number" className="form-control" min={5} value={form.duration_minutes} onChange={(e) => set('duration_minutes', parseInt(e.target.value))} />
            </div>
          </div>
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Chuyên khoa</label>
              <select className="form-control" value={form.specialization_id} onChange={(e) => set('specialization_id', e.target.value)}>
                <option value="">-- Chung --</option>
                {specs?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Bảo hành (tháng)</label>
              <input type="number" className="form-control" min={0} placeholder="0" value={form.warranty_months} onChange={(e) => set('warranty_months', e.target.value)} />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={isPending || !form.name || form.price === ''} onClick={() => mutate(form)}>
            {isPending ? 'Đang lưu...' : (isEdit ? 'Lưu thay đổi' : 'Thêm dịch vụ')}
          </button>
        </div>
      </div>
    </div>
  )
}

// ===== Specialization Modal =====
function SpecModal({ spec, onClose, onSuccess }) {
  const [form, setForm] = useState({ name: spec?.name || '', description: spec?.description || '' })
  const { mutate, isPending } = useMutation({
    mutationFn: (data) => spec ? catalogApi.updateSpecialization(spec.id,data) : catalogApi.createSpecialization(data),
    onSuccess: () => { toast.success(spec?'Đã cập nhật chuyên khoa':'Thêm chuyên khoa thành công!'); onSuccess() },
    onError: (err) => toast.error(err.response?.data?.message || 'Lỗi'),
  })
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{spec?'Sửa chuyên khoa':'Thêm chuyên khoa'}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Tên chuyên khoa <span className="required">*</span></label>
            <input className="form-control" placeholder="VD: Nội nha..." value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Mô tả</label>
            <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={isPending || !form.name} onClick={() => mutate(form)}>
            {isPending ? 'Đang lưu...' : (spec?'Lưu':'Thêm')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ServicesPage() {
  const currentUser=useAuthStore(s=>s.user),canEdit=hasPermission(currentUser,'services.update','admin','owner'),canCreate=hasPermission(currentUser,'services.create','admin','owner'),canDelete=hasPermission(currentUser,'services.delete','admin'),canCreateSpec=hasPermission(currentUser,'specializations.create','admin'),canEditSpec=hasPermission(currentUser,'specializations.update','admin')
  const [search,setSearch]=useState(''),[activeFilter,setActiveFilter]=useState('all')
  const [editSpec,setEditSpec]=useState(null)
  const qc = useQueryClient()
  const [tab, setTab] = useState('services')
  const [showServiceModal, setShowServiceModal] = useState(false)
  const [editService, setEditService] = useState(null)
  const [showSpecModal, setShowSpecModal] = useState(false)

  const { data: services, isLoading: loadSvc, isError:svcError, refetch:reloadSvc } = useQuery({
    queryKey: ['services-management', canEdit],
    queryFn: () => catalogApi.getServices(canEdit ? { include_inactive: true } : undefined).then((r) => r.data.data),
  })

  const { data: specs, isLoading: loadSpec, isError:specError, refetch:reloadSpec } = useQuery({
    queryKey: ['specializations'],
    queryFn: () => catalogApi.getSpecializations().then((r) => r.data.data),
  })

  const { mutate: toggleService, isPending:changingService } = useMutation({
    mutationFn: (service) => catalogApi.updateService(service.id, { is_active: !service.is_active }),
    onError: e => toast.error(e.response?.data?.message || 'Không thể cập nhật trạng thái dịch vụ'),
    onSuccess: () => { toast.success('Đã cập nhật trạng thái dịch vụ'); qc.invalidateQueries({ predicate: query => ["services","services-catalog","services-management"].includes(query.queryKey[0]) }) },
  })

  const handleSuccess = () => {
    qc.invalidateQueries({ predicate: query => ["services","services-catalog","services-management"].includes(query.queryKey[0]) })
    qc.invalidateQueries({ queryKey: ['specializations'] })
    setShowServiceModal(false)
    setEditService(null)
    setEditSpec(null)
    setShowSpecModal(false)
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Dịch vụ & Chuyên khoa</h2>
          <p>Quản lý danh mục dịch vụ và chuyên khoa nha khoa</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {tab === 'services' && canCreate && (
            <button className="btn btn-primary" onClick={() => setShowServiceModal(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Thêm dịch vụ
            </button>
          )}
          {tab === 'specs' && canCreateSpec && (
            <button className="btn btn-primary" onClick={() => setShowSpecModal(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Thêm chuyên khoa
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 20, maxWidth: 300 }}>
        <div className={`tab ${tab === 'services' ? 'active' : ''}`} onClick={() => setTab('services')}>
          Dịch vụ ({services?.length || 0})
        </div>
        <div className={`tab ${tab === 'specs' ? 'active' : ''}`} onClick={() => setTab('specs')}>
          Chuyên khoa ({specs?.length || 0})
        </div>
      </div>

      <div className="filter-bar"><input className="form-control" aria-label="Tìm danh mục" placeholder="Tìm theo tên hoặc mô tả…" value={search} onChange={e=>setSearch(e.target.value)}/>{tab==='services'&&canEdit&&<select className="form-control" aria-label="Trạng thái dịch vụ" value={activeFilter} onChange={e=>setActiveFilter(e.target.value)}><option value="all">Tất cả dịch vụ</option><option value="active">Đang hiển thị</option><option value="inactive">Đã ẩn</option></select>}</div>
      {(tab==='services'?svcError:specError)&&<div role="alert" className="card-body">Không tải được danh mục. <button className="btn btn-secondary" onClick={()=>tab==='services'?reloadSvc():reloadSpec()}>Thử lại</button></div>}
      {/* Services Tab */}
      {tab === 'services' && (
        <div className="card">
          <div className="table-wrapper">
            {loadSvc ? (
              <div className="loading-overlay"><div className="spinner spinner-lg" /></div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tên dịch vụ</th>
                    <th>Chuyên khoa</th>
                    <th>Giá</th>
                    <th>Thời gian</th>
                    <th>Bảo hành</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {(services || []).filter(s=>(s.name+' '+(s.description||'')).toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'))&&(activeFilter==='all'||(activeFilter==='active'?s.is_active:!s.is_active))).map((svc) => (
                    <tr key={svc.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{svc.name}{!svc.is_active&&<small> · Đã ẩn</small>}</div>
                        {svc.description && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{svc.description.slice(0, 60)}...</div>}
                      </td>
                      <td>
                        {svc.specialization ? (
                          <span className="badge badge-info">{svc.specialization.name}</span>
                        ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Tổng quát</span>}
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--success)' }}>{formatCurrency(svc.price)}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{svc.duration_minutes} phút</td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {svc.warranty_months ? `${svc.warranty_months} tháng` : '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {canEdit&&<button className="btn btn-sm btn-secondary" onClick={() => setEditService(svc)}>Sửa</button>}
                          {(svc.is_active?canDelete:canEdit)&&<button className="btn btn-sm btn-danger" disabled={changingService} onClick={() => toggleService(svc)}>{svc.is_active ? 'Ẩn' : 'Hiện lại'}</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Specializations Tab */}
      {tab === 'specs' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {loadSpec ? (
            <div className="loading-overlay"><div className="spinner spinner-lg" /></div>
          ) : (specs || []).filter(s=>(s.name+' '+(s.description||'')).toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'))).map((spec, i) => (
            <div key={spec.id} className="card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 12,
                  background: `hsl(${i * 45}, 70%, 25%)`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20, flexShrink: 0
                }}>🦷</div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ marginBottom: 4, fontSize: 14 }}>{spec.name}</h4>{canEditSpec&&<button className="btn btn-sm btn-secondary" onClick={()=>setEditSpec(spec)}>Sửa chuyên khoa</button>}
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>{spec.description || '—'}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {(showServiceModal || editService) && (
        <ServiceModal
          service={editService}
          specs={specs}
          onClose={() => { setShowServiceModal(false); setEditService(null) }}
          onSuccess={handleSuccess}
        />
      )}
      {(showSpecModal || editSpec) && <SpecModal spec={editSpec} onClose={() => { setShowSpecModal(false);setEditSpec(null) }} onSuccess={handleSuccess} />}
    </div>
  )
}
