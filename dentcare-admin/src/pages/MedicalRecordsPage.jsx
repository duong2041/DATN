import { CalendarDays as FollowUpCalendar } from 'lucide-react'
import './follow-up.css'
import DateInput from '../DateInput'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { medicalApi, patientApi, catalogApi, userApi } from '../lib/api'
import useAuthStore from '../stores/authStore'
import { clinicDate, formatDate, formatCurrency } from '../lib/utils'

function CreateRecordModal({ onClose, onSuccess }) {
  const isAdmin = useAuthStore(state => state.hasRole('admin'))
  const { data: doctors = [] } = useQuery({ queryKey: ['doctors-list'], queryFn: () => userApi.getDoctors().then(r => r.data.data), enabled: isAdmin })
  const [form, setForm] = useState({
    patient_id: '',
    dentist_id: '',
    visit_date: clinicDate(),
    chief_complaint: '',
    examination_notes: '',
    diagnosis: '',
    treatment_plan: '',
    blood_pressure: '',
    notes: '',
    follow_up_date: '',
    treatments: [],
    prescriptions: [],
  })

  // Selected treatment to add
  const [treatmentItem, setTreatmentItem] = useState({
    service_id: '',
    tooth_number: '',
    quantity: 1,
    unit_price: 0,
    notes: '',
  })

  // Selected prescription to add
  const [rxItem, setRxItem] = useState({
    medicine_id: '',
    dosage: 'Ngày 2 lần, mỗi lần 1 viên',
    duration_days: 5,
    quantity: 10,
    instructions: 'Uống sau khi ăn no',
  })

  // Load patients
  const { data: patientsData } = useQuery({
    queryKey: ['patients-list-select'],
    queryFn: () => patientApi.getAll({ limit: 100 }),
  })
  const patients = patientsData?.data?.data || []

  // Load services
  const { data: servicesData } = useQuery({
    queryKey: ['services-catalog'],
    queryFn: () => catalogApi.getServices(),
  })
  const services = servicesData?.data?.data || []

  // Load medicines
  const { data: medicinesData } = useQuery({
    queryKey: ['medicines-catalog'],
    queryFn: () => catalogApi.getMedicines(),
  })
  const medicines = medicinesData?.data?.data || []

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => medicalApi.create(data),
    onSuccess: () => {
      toast.success('Tạo hồ sơ bệnh án thành công!')
      onSuccess()
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Có lỗi xảy ra khi tạo bệnh án')
    },
  })

  const handleAddTreatment = () => {
    if (!treatmentItem.service_id) {
      toast.error('Vui lòng chọn dịch vụ')
      return
    }
    const srv = services.find((s) => s.id === parseInt(treatmentItem.service_id))
    const newItem = {
      ...treatmentItem,
      service_id: parseInt(treatmentItem.service_id),
      service_name: srv?.name || 'Dịch vụ',
      unit_price: srv?.price || 0,
      quantity: parseInt(treatmentItem.quantity) || 1,
    }
    setForm((f) => ({ ...f, treatments: [...f.treatments, newItem] }))
    setTreatmentItem({ service_id: '', tooth_number: '', quantity: 1, unit_price: 0, notes: '' })
  }

  const handleRemoveTreatment = (index) => {
    setForm((f) => ({ ...f, treatments: f.treatments.filter((_, i) => i !== index) }))
  }

  const handleAddRx = () => {
    if (!rxItem.medicine_id) {
      toast.error('Vui lòng chọn thuốc')
      return
    }
    const med = medicines.find((m) => m.id === parseInt(rxItem.medicine_id))
    const newItem = {
      ...rxItem,
      medicine_id: parseInt(rxItem.medicine_id),
      medicine_name: med?.name || 'Thuốc',
      unit: med?.unit || 'viên',
      quantity: parseInt(rxItem.quantity) || 1,
    }
    setForm((f) => ({ ...f, prescriptions: [...f.prescriptions, newItem] }))
    setRxItem({ medicine_id: '', dosage: 'Ngày 2 lần, mỗi lần 1 viên', duration_days: 5, quantity: 10, instructions: 'Uống sau khi ăn no' })
  }

  const handleRemoveRx = (index) => {
    setForm((f) => ({ ...f, prescriptions: f.prescriptions.filter((_, i) => i !== index) }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.patient_id) {
      toast.error('Vui lòng chọn bệnh nhân!')
      return
    }
    if (!form.diagnosis && !form.chief_complaint) {
      toast.error('Vui lòng nhập lý do khám hoặc chẩn đoán!')
      return
    }
    if (isAdmin && !form.dentist_id) return toast.error('Vui lòng chọn bác sĩ phụ trách')
    mutate({ ...form, dentist_id: form.dentist_id || undefined })
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-lg" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '850px', maxHeight: '90vh', overflowY: 'auto' }}>
        <div className="modal-header">
          <h3>🩺 Lập hồ sơ bệnh án mới</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {isAdmin && <div className="form-group"><label className="form-label">Bác sĩ phụ trách</label><select className="form-control" required value={form.dentist_id} onChange={e => setForm({ ...form, dentist_id: e.target.value })}><option value="">-- Chọn bác sĩ --</option>{doctors.map(d => <option key={d.id} value={d.id}>{d.full_name}</option>)}</select></div>}
          {/* Patient and Visit Date */}
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Bệnh nhân <span className="required">*</span></label>
              <select
                className="form-control"
                value={form.patient_id}
                onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
                required
              >
                <option value="">-- Chọn bệnh nhân --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.patient_code}) - {p.phone || 'Không có SĐT'}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Ngày khám <span className="required">*</span></label>
              <DateInput
                type="date"
                className="form-control"
                value={form.visit_date}
                onChange={(e) => setForm({ ...form, visit_date: e.target.value })}
                required
              />
            </div>
          </div>

          {/* Chief Complaint & Blood Pressure */}
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Lý do khám / Triệu chứng chính <span className="required">*</span></label>
              <input
                type="text"
                className="form-control"
                placeholder="Ví dụ: Đau nhức răng hàm dưới, chảy máu chân răng..."
                value={form.chief_complaint}
                onChange={(e) => setForm({ ...form, chief_complaint: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Huyết áp / Chỉ số sinh tồn</label>
              <input
                type="text"
                className="form-control"
                placeholder="Ví dụ: 120/80 mmHg"
                value={form.blood_pressure}
                onChange={(e) => setForm({ ...form, blood_pressure: e.target.value })}
              />
            </div>
          </div>

          {/* Exam notes and Diagnosis */}
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Khám lâm sàng</label>
              <textarea
                className="form-control"
                rows="2"
                placeholder="Ghi chú quan sát lâm sàng..."
                value={form.examination_notes}
                onChange={(e) => setForm({ ...form, examination_notes: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Chẩn đoán xác định <span className="required">*</span></label>
              <textarea
                className="form-control"
                rows="2"
                placeholder="Ví dụ: Viêm tủy răng không hồi phục răng 36..."
                value={form.diagnosis}
                onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                required
              />
            </div>
          </div>

          {/* Treatment plan */}
          <div className="form-group">
            <label className="form-label">Phác đồ điều trị</label>
            <textarea
              className="form-control"
              rows="2"
              placeholder="Phương hướng và kế hoạch điều trị..."
              value={form.treatment_plan}
              onChange={(e) => setForm({ ...form, treatment_plan: e.target.value })}
            />
          </div>

          {/* Treatment details section */}
          <div className="card" style={{ padding: '14px', background: 'var(--bg-surface, #f5f7fb)', border: '1px solid var(--border)' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: 'var(--primary, #0e7490)' }}>
              🦷 Thủ thuật / Dịch vụ thực hiện
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '8px', alignItems: 'end' }}>
              <div>
                <label style={{ fontSize: '12px', color: '#475569' }}>Dịch vụ</label>
                <select
                  className="form-control"
                  value={treatmentItem.service_id}
                  onChange={(e) => setTreatmentItem({ ...treatmentItem, service_id: e.target.value })}
                >
                  <option value="">-- Chọn thủ thuật --</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({formatCurrency(s.price)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '12px', color: '#475569' }}>Vị trí răng</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="R16, R36..."
                  value={treatmentItem.tooth_number}
                  onChange={(e) => setTreatmentItem({ ...treatmentItem, tooth_number: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', color: '#475569' }}>Số lượng</label>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  value={treatmentItem.quantity}
                  onChange={(e) => setTreatmentItem({ ...treatmentItem, quantity: e.target.value })}
                />
              </div>
              <button type="button" className="btn btn-primary" onClick={handleAddTreatment} style={{ height: '38px' }}>
                + Thêm
              </button>
            </div>

            {form.treatments.length > 0 && (
              <div style={{ marginTop: '12px' }}>
                <table className="data-table" style={{ fontSize: '13px' }}>
                  <thead>
                    <tr>
                      <th>Dịch vụ</th>
                      <th>Vị trí răng</th>
                      <th>SL</th>
                      <th>Đơn giá</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.treatments.map((t, idx) => (
                      <tr key={idx}>
                        <td>{t.service_name}</td>
                        <td>{t.tooth_number || '-'}</td>
                        <td>{t.quantity}</td>
                        <td>{formatCurrency(t.unit_price)}</td>
                        <td>
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => handleRemoveTreatment(idx)}>
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Prescriptions section */}
          <div className="card" style={{ padding: '14px', background: 'var(--bg-surface, #f5f7fb)', border: '1px solid var(--border)' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#047857' }}>
              💊 Đơn thuốc kèm theo
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr auto', gap: '8px', alignItems: 'end' }}>
              <div>
                <label style={{ fontSize: '12px', color: '#475569' }}>Thuốc</label>
                <select
                  className="form-control"
                  value={rxItem.medicine_id}
                  onChange={(e) => setRxItem({ ...rxItem, medicine_id: e.target.value })}
                >
                  <option value="">-- Chọn thuốc --</option>
                  {medicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '12px', color: '#475569' }}>Cách dùng</label>
                <input
                  type="text"
                  className="form-control"
                  value={rxItem.dosage}
                  onChange={(e) => setRxItem({ ...rxItem, dosage: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', color: '#475569' }}>Số lượng</label>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  value={rxItem.quantity}
                  onChange={(e) => setRxItem({ ...rxItem, quantity: e.target.value })}
                />
              </div>
              <button type="button" className="btn btn-secondary" onClick={handleAddRx} style={{ height: '38px' }}>
                + Thêm
              </button>
            </div>

            {form.prescriptions.length > 0 && (
              <div style={{ marginTop: '12px' }}>
                <table className="data-table" style={{ fontSize: '13px' }}>
                  <thead>
                    <tr>
                      <th>Tên thuốc</th>
                      <th>Cách dùng</th>
                      <th>SL</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.prescriptions.map((p, idx) => (
                      <tr key={idx}>
                        <td>{p.medicine_name}</td>
                        <td>{p.dosage}</td>
                        <td>{p.quantity} {p.unit}</td>
                        <td>
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => handleRemoveRx(idx)}>
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Notes and follow up */}
          <div className="form-row cols-2">
            <div className="form-group">
              <label className="form-label">Lời dặn / Ghi chú</label>
              <input
                type="text"
                className="form-control"
                placeholder="Kiêng ăn đồ cứng, tái khám sau 7 ngày..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label follow-up-date-label"><FollowUpCalendar size={17} aria-hidden="true"/> Ngày hẹn tái khám</label>
              <DateInput
                type="date"
                className="form-control"
                value={form.follow_up_date}
                onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })}
              />
            </div>
          </div>

          <div className="modal-footer" style={{ marginTop: '10px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn btn-primary" disabled={isPending}>
              {isPending ? 'Đang lưu...' : 'Lưu hồ sơ bệnh án'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function RecordDetailModal({ recordId, onClose }) {
  const { data, isLoading } = useQuery({
    queryKey: ['medical-record-detail', recordId],
    queryFn: () => medicalApi.getById(recordId),
    enabled: !!recordId,
  })

  const record = data?.data?.data

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-lg" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto' }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0 }}>Chi tiết bệnh án: {record?.record_code || '---'}</h3>
            <span style={{ fontSize: '12.5px', color: '#475569' }}>
              Ngày khám: {record ? formatDate(record.visit_date) : '---'}
            </span>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '30px', color: '#475569' }}>Đang tải dữ liệu...</div>
          ) : !record ? (
            <div style={{ textAlign: 'center', padding: '30px', color: '#b91c1c' }}>Không tìm thấy hồ sơ</div>
          ) : (
            <>
              {/* Patient & Doctor Card */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', padding: '12px', background: 'var(--bg-surface, #f5f7fb)', borderRadius: '8px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: '#475569' }}>BỆNH NHÂN</div>
                  <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '2px' }}>
                    {record.patient?.full_name}
                  </div>
                  <div style={{ fontSize: '13px', color: '#334155' }}>Mã BN: {record.patient?.patient_code} | SĐT: {record.patient?.phone || 'Chưa cập nhật'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: '#475569' }}>BÁC SĨ PHỤ TRÁCH</div>
                  <div style={{ fontSize: '15px', fontWeight: 600, color: '#0e7490', marginTop: '2px' }}>
                    BS. {record.dentist?.full_name || 'Hệ thống'}
                  </div>
                  <div style={{ fontSize: '13px', color: '#334155' }}>Huyết áp: {record.blood_pressure || 'Chưa đo'}</div>
                </div>
              </div>

              {/* Diagnosis info */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '13px' }}>Triệu chứng / Lý do khám: </span>
                  <span style={{ color: 'var(--text-primary)' }}>{record.chief_complaint || '---'}</span>
                </div>
                <div>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '13px' }}>Chẩn đoán xác định: </span>
                  <span style={{ color: '#b91c1c', fontWeight: 600 }}>{record.diagnosis || '---'}</span>
                </div>
                {record.treatment_plan && (
                  <div>
                    <span style={{ fontWeight: 600, color: '#475569', fontSize: '13px' }}>Phác đồ điều trị: </span>
                    <span style={{ color: '#334155' }}>{record.treatment_plan}</span>
                  </div>
                )}
                {record.notes && (
                  <div>
                    <span style={{ fontWeight: 600, color: '#475569', fontSize: '13px' }}>Lời dặn bác sĩ: </span>
                    <span style={{ color: '#854d0e' }}>{record.notes}</span>
                  </div>
                )}
              </div>

              {/* Treatments Table */}
              <div>
                <h4 style={{ fontSize: '14px', color: 'var(--primary, #0e7490)', margin: '10px 0 8px 0' }}>
                  🦷 Các thủ thuật đã thực hiện ({record.treatments?.length || 0})
                </h4>
                {record.treatments?.length > 0 ? (
                  <table className="data-table" style={{ fontSize: '13px' }}>
                    <thead>
                      <tr>
                        <th>Tên dịch vụ</th>
                        <th>Vị trí răng</th>
                        <th>Số lượng</th>
                        <th>Thành tiền</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {record.treatments.map((t) => (
                        <tr key={t.id}>
                          <td>{t.service?.name || 'Thủ thuật nha khoa'}</td>
                          <td>{t.tooth_number || 'Toàn hàm'}</td>
                          <td>{t.quantity}</td>
                          <td style={{ fontWeight: 600 }}>{formatCurrency(t.total_price)}</td>
                          <td>
                            <span className="badge badge-success">Hoàn thành</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div style={{ color: '#475569', fontSize: '13px' }}>Không có thủ thuật nào</div>
                )}
              </div>

              {/* Prescriptions Table */}
              <div>
                <h4 style={{ fontSize: '14px', color: '#047857', margin: '10px 0 8px 0' }}>
                  💊 Đơn thuốc ({record.prescriptions?.length || 0})
                </h4>
                {record.prescriptions?.length > 0 ? (
                  <table className="data-table" style={{ fontSize: '13px' }}>
                    <thead>
                      <tr>
                        <th>Tên thuốc</th>
                        <th>Số lượng</th>
                        <th>Liều lượng & Hướng dẫn</th>
                      </tr>
                    </thead>
                    <tbody>
                      {record.prescriptions.map((p) => (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 600 }}>{p.medicine?.name}</td>
                          <td>{p.quantity} {p.medicine?.unit || 'viên'}</td>
                          <td>{p.dosage} - {p.instructions || 'Uống theo chỉ định'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div style={{ color: '#475569', fontSize: '13px' }}>Không kê đơn thuốc</div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  )
}

export default function MedicalRecordsPage() {
  const canCreate=useAuthStore(s=>s.can('medical_records.create','admin','dentist'));
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedRecordId, setSelectedRecordId] = useState(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['medical-records', page, search],
    queryFn: () => medicalApi.getAll({ page, limit: 10, search: search.trim() || undefined }),
  })

  const records = data?.data?.data || []
  const pagination = data?.data?.meta || { total: 0, totalPages: 1 }

  return (
    <div className="page-container">
      {/* Action Header */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>
            Hồ sơ bệnh án điện tử (EMR)
          </h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#475569' }}>
            Quản lý lịch sử khám, chẩn đoán, điều trị nha khoa và đơn thuốc của bệnh nhân
          </p>
        </div>
        {canCreate && <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          + Tạo hồ sơ bệnh án
        </button>}
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: '20px', padding: '14px 18px' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <input
              type="text"
              className="form-control"
              placeholder="🔍 Tìm kiếm theo tên bệnh nhân, mã bệnh nhân, số điện thoại..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
        </div>
      </div>

      {/* Records Table */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Mã bệnh án</th>
              <th>Bệnh nhân</th>
              <th>Bác sĩ</th>
              <th>Ngày khám</th>
              <th>Lý do / Chẩn đoán</th>
              <th>Dịch vụ điều trị</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: '#475569' }}>
                  Đang tải danh sách hồ sơ bệnh án...
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#475569' }}>
                  Chưa có hồ sơ bệnh án nào.
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span style={{ fontWeight: 600, color: 'var(--primary, #0e7490)', fontFamily: 'monospace' }}>
                      {r.record_code}
                    </span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.patient?.full_name || 'Khách vãng lai'}</div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      {r.patient?.patient_code} - {r.patient?.phone || ''}
                    </div>
                  </td>
                  <td>
                    <span style={{ color: '#334155' }}>BS. {r.dentist?.full_name || 'Chưa chỉ định'}</span>
                  </td>
                  <td>
                    <span style={{ color: '#475569' }}>{formatDate(r.visit_date)}</span>
                  </td>
                  <td style={{ maxWidth: '240px' }}>
                    <div style={{ color: 'var(--text-primary)', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {r.diagnosis || r.chief_complaint || 'Khám tổng quát'}
                    </div>
                    {r.chief_complaint && r.diagnosis && (
                      <div style={{ fontSize: '12px', color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {r.chief_complaint}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className="badge badge-info">
                      {r.treatments?.length || 0} thủ thuật
                    </span>
                  </td>
                  <td>
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => setSelectedRecordId(r.id)}
                    >
                      👁 Xem chi tiết
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="pagination" style={{ padding: '14px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              className="btn btn-sm btn-secondary"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Trước
            </button>
            <span style={{ alignSelf: 'center', fontSize: '13px', color: '#475569' }}>
              Trang {page} / {pagination.totalPages} ({pagination.total} hồ sơ)
            </span>
            <button
              className="btn btn-sm btn-secondary"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage(page + 1)}
            >
              Sau
            </button>
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreateModal && (
        <CreateRecordModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false)
            queryClient.invalidateQueries({ queryKey: ['medical-records'] })
          }}
        />
      )}

      {selectedRecordId && (
        <RecordDetailModal
          recordId={selectedRecordId}
          onClose={() => setSelectedRecordId(null)}
        />
      )}
    </div>
  )
}
