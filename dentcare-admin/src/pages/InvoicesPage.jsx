import { CreateInvoice as VisitInvoice } from '../portals/Portal'
import useAuthStore from '../stores/authStore'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { invoiceApi } from '../lib/api'
import { formatCurrency, formatDate, invoiceStatusConfig } from '../lib/utils'

function CreateInvoiceModal({onClose,onSuccess}){
 return <VisitInvoice onClose={onClose} onCreated={()=>onSuccess()}/>;
}

function PaymentModal({ invoice, onClose, onSuccess }) {
  const [method, setMethod] = useState('cash')
  const [amount, setAmount] = useState(invoice.total_amount - invoice.paid_amount)

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => invoiceApi.processPayment(invoice.id, data),
    onSuccess: () => { toast.success('Thanh toán thành công!'); onSuccess() },
    onError: (err) => toast.error(err.response?.data?.message || 'Lỗi thanh toán'),
  })

  const remaining = invoice.total_amount - invoice.paid_amount

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Thanh toán hóa đơn</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div style={{ background: 'var(--primary-bg)', border: '1px solid rgba(14,165,233,0.3)', borderRadius: 8, padding: '14px 16px', marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
              <span style={{ color: 'var(--text-muted)' }}>Mã HD:</span>
              <span style={{ fontFamily: 'monospace', color: 'var(--primary-light)' }}>{invoice.invoice_code}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
              <span style={{ color: 'var(--text-muted)' }}>Tổng tiền:</span>
              <span style={{ fontWeight: 600 }}>{formatCurrency(invoice.total_amount)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ color: 'var(--text-muted)' }}>Còn lại:</span>
              <span style={{ fontWeight: 700, color: 'var(--warning)' }}>{formatCurrency(remaining)}</span>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Phương thức thanh toán</label>
            <select className="form-control" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="cash">Tiền mặt</option>
              <option value="bank_transfer">Chuyển khoản</option>
              <option value="card">Thẻ tín dụng/ghi nợ</option>
              <option value="qr_code">Mã QR (thu ngân xác nhận)</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Số tiền thanh toán (₫)</label>
            <input type="number" className="form-control" min={0} max={remaining} value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)} />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button className="btn btn-success" disabled={isPending || amount <= 0 || amount > remaining}
            onClick={() => mutate({ payment_method: method, paid_amount: amount })}>
            {isPending ? 'Đang xử lý...' : `Thanh toán ${formatCurrency(amount)}`}
          </button>
        </div>
      </div>
    </div>
  )
}

function InvoiceDetailModal({id,onClose}) {
 const q=useQuery({queryKey:['invoice-detail',id],queryFn:()=>invoiceApi.getById(id).then(r=>r.data.data)}),inv=q.data
 return <div className="modal-overlay"><div className="modal modal-lg"><div className="modal-header"><h3>Chi tiết hóa đơn</h3><button className="modal-close" onClick={onClose}>✕</button></div><div className="modal-body">{q.isPending?<p>Đang tải hóa đơn…</p>:q.isError?<div role="alert">Không tải được hóa đơn. <button className="btn btn-secondary" onClick={()=>q.refetch()}>Thử lại</button></div>:inv&&<><h4>{inv.invoice_code}</h4>{inv.payment_simulated&&<p className="alert">Thanh toán mô phỏng — không thu tiền thật. {inv.simulation_confirmation_pending?'Chờ thu ngân xác nhận.':'Thu ngân đã xác nhận.'}</p>}<p>Bệnh nhân: {inv.patient?.full_name||'Chưa cập nhật'}</p><p>Ngày lập: {formatDate(inv.createdAt||inv.created_at)}</p><p>Trạng thái: {invoiceStatusConfig[inv.payment_status]?.label||inv.payment_status}</p><div className="table-wrapper"><table className="data-table"><thead><tr><th>Nội dung</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead><tbody>{(inv.items||[]).map(item=><tr key={item.id}><td>{item.description||item.service?.name||item.medicine?.name||'Chi tiết'}</td><td>{item.quantity}</td><td>{formatCurrency(item.unit_price)}</td><td>{formatCurrency(item.total_price)}</td></tr>)}</tbody></table></div><p>Tạm tính: {formatCurrency(inv.subtotal)}</p><p>Giảm giá hóa đơn: {formatCurrency(inv.discount_amount)}</p><p>Tổng tiền: {formatCurrency(inv.total_amount)}</p><p>Đã thanh toán: {formatCurrency(inv.paid_amount)}</p><p>Còn lại: {formatCurrency(Math.max(0,Number(inv.total_amount)-Number(inv.paid_amount)))}</p>{inv.notes&&<p>Ghi chú: {inv.notes}</p>}</>}</div><div className="modal-footer"><button className="btn btn-secondary" onClick={onClose}>Đóng</button></div></div></div>
}

export default function InvoicesPage() {
  const [detailId,setDetailId]=useState(null)
  const canPay=useAuthStore(s=>s.can('invoices.pay','admin','cashier'));
  const canEdit=useAuthStore(s=>s.can('invoices.create','admin','cashier'));
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [payInvoice, setPayInvoice] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', page, statusFilter],
    queryFn: () => invoiceApi.getAll({ page, limit: 15, payment_status: statusFilter || undefined }).then((r) => r.data),
  })

  const invoices = data?.data || []
  const meta = data?.meta || {}

  const handleSuccess = () => {
    qc.invalidateQueries({ predicate: query => ["invoices","invoices-paid","dashboard","revenue"].includes(query.queryKey[0]) })
    setShowCreate(false)
    setPayInvoice(null)
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Hóa đơn & Thanh toán</h2>
          <p>Quản lý hóa đơn dịch vụ</p>
        </div>
        {canEdit && <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Tạo hóa đơn
        </button>}
      </div>

      {/* Filter */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div className="filter-bar">
            <select className="form-control" style={{ width: 220 }} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
              <option value="">Tất cả trạng thái</option>
              <option value="unpaid">Chưa thanh toán</option>
              <option value="partial">Thanh toán 1 phần</option>
              <option value="paid">Đã thanh toán</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-wrapper">
          {isLoading ? (
            <div className="loading-overlay"><div className="spinner spinner-lg" /></div>
          ) : invoices.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
              </div>
              <p>Không có hóa đơn nào</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mã HD</th>
                  <th>Bệnh nhân</th>
                  <th>Tổng tiền</th>
                  <th>Đã trả</th>
                  <th>Còn lại</th>
                  <th>Ngày tạo</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const cfg = invoiceStatusConfig[inv.payment_status] || { label: inv.payment_status, class: 'badge-neutral' }
                  const remaining = inv.total_amount - inv.paid_amount
                  return (
                    <tr key={inv.id}>
                      <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--accent)' }}>{inv.invoice_code}</td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{inv.patient?.full_name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{inv.patient?.patient_code}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatCurrency(inv.total_amount)}</td>
                      <td style={{ color: 'var(--success)' }}>{formatCurrency(inv.paid_amount)}</td>
                      <td style={{ color: remaining > 0 ? 'var(--warning)' : 'var(--text-muted)' }}>
                        {remaining > 0 ? formatCurrency(remaining) : '—'}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDate(inv.createdAt || inv.created_at)}</td>
                      <td><span className={`badge ${cfg.class}`}>{cfg.label}</span>{inv.payment_simulated&&<small> · Mô phỏng</small>}</td>
                      <td>
                        <button className="btn btn-sm btn-secondary" onClick={()=>setDetailId(inv.id)}>Xem</button>
                        {canPay && !['paid','refunded'].includes(inv.payment_status) && (
                          <button className="btn btn-sm btn-success" onClick={() => setPayInvoice(inv)}>
                            Thanh toán
                          </button>
                        )}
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

      {detailId && <InvoiceDetailModal id={detailId} onClose={()=>setDetailId(null)}/>}
      {showCreate && <CreateInvoiceModal onClose={() => setShowCreate(false)} onSuccess={handleSuccess} />}
      {payInvoice && <PaymentModal invoice={payInvoice} onClose={() => setPayInvoice(null)} onSuccess={handleSuccess} />}
    </div>
  )
}
