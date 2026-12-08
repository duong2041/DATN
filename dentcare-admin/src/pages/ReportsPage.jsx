import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { reportApi, invoiceApi } from '../lib/api'
import { formatCurrency, formatDate } from '../lib/utils'
import {
   BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from 'recharts'

const MONTH_NAMES = ['Tháng 1','Tháng 2','Tháng 3','Tháng 4','Tháng 5','Tháng 6',
  'Tháng 7','Tháng 8','Tháng 9','Tháng 10','Tháng 11','Tháng 12']

const CustomTooltip = ({ active, payload, label, isCurrency }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px', fontSize: 13 }}>
      <p style={{ color: 'var(--text-muted)', marginBottom: 4 }}>{label}</p>
      {payload.map((e, i) => (
        <p key={i} style={{ color: e.color, fontWeight: 600 }}>
          {e.name}: {isCurrency ? formatCurrency(e.value) : e.value.toLocaleString('vi-VN')}
        </p>
      ))}
    </div>
  )
}

export default function ReportsPage() {
  const [year, setYear] = useState(new Date().getFullYear())
  const period = 'monthly'

  const { data: revenue, isPending, error, refetch } = useQuery({
    queryKey: ['revenue', period, year],
    queryFn: () => reportApi.getRevenue({ period, year }).then((r) => r.data.data),
  })


  const { data: topDocs } = useQuery({
    queryKey: ['top-docs'],
    queryFn: () => reportApi.getTopDoctors({ limit: 10 }).then((r) => r.data.data),
  })

  const { data: recentInvoices } = useQuery({
    queryKey: ['invoices-paid'],
    queryFn: () => invoiceApi.getAll({ payment_status: 'paid', limit: 10 }).then((r) => r.data.data),
  })

  // Monthly revenue chart data
  const monthlyChartData = Array.from({ length: 12 }, (_, i) => {
    const d = revenue?.find((r) => parseInt(r.period) === i + 1)
    return {
      name: MONTH_NAMES[i].replace('Tháng ', 'T'),
      fullName: MONTH_NAMES[i],
      revenue: d ? parseFloat(d.total_revenue) : 0,
      invoices: d ? parseInt(d.invoice_count) : 0,
    }
  })

  if(isPending) return <div className="loading-overlay">Đang tải báo cáo…</div>
  if(error) return <div className="card" role="alert">Không tải được báo cáo. <button className="btn btn-secondary" onClick={()=>refetch()}>Thử lại</button></div>
  const totalRevenue = monthlyChartData.reduce((s, d) => s + d.revenue, 0)
  const totalInvoices = monthlyChartData.reduce((s, d) => s + d.invoices, 0)
  const avgRevenue = totalInvoices > 0 ? totalRevenue / totalInvoices : 0

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Báo cáo & Thống kê</h2>
          <p>Doanh thu hóa đơn đã tất toán, không gồm thanh toán mô phỏng; thời gian theo giờ Việt Nam</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input aria-label="Năm báo cáo" className="form-control" style={{ width: 110 }} type="number" min="1" max="9999" value={year} onChange={e=>{const y=e.target.valueAsNumber;if(Number.isInteger(y)&&y>0&&y<=9999)setYear(y)}}/>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-3" style={{ marginBottom: 28 }}>
        <div className="stat-card" style={{ '--stat-color': 'var(--success)' }}>
          <div className="stat-card-icon" style={{ background: 'var(--success-bg)' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
          <div className="stat-card-value">{formatCurrency(totalRevenue)}</div>
          <div className="stat-card-label">Tổng doanh thu năm {year}</div>
        </div>
        <div className="stat-card" style={{ '--stat-color': 'var(--primary)' }}>
          <div className="stat-card-icon" style={{ background: 'var(--primary-bg)' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
          </div>
          <div className="stat-card-value">{totalInvoices.toLocaleString('vi-VN')}</div>
          <div className="stat-card-label">Tổng hóa đơn đã thanh toán</div>
        </div>
        <div className="stat-card" style={{ '--stat-color': 'var(--accent)' }}>
          <div className="stat-card-icon" style={{ background: 'rgba(6,182,212,0.1)' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
          </div>
          <div className="stat-card-value">{formatCurrency(avgRevenue)}</div>
          <div className="stat-card-label">Doanh thu trung bình / hóa đơn</div>
        </div>
      </div>

      {/* Revenue Chart */}
      <div className="card" style={{ marginBottom: 28 }}>
        <div className="card-header">
          <div className="card-title">Biểu đồ doanh thu tháng - {year}</div>
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Tổng: <strong style={{ color: 'var(--success)' }}>{formatCurrency(totalRevenue)}</strong>
            </span>
          </div>
        </div>
        <div className="card-body">
          <div style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 5, right: 20, left: 20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0ea5e9" stopOpacity={1}/>
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.8}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => v >= 1000000 ? `${(v/1000000).toFixed(0)}M` : `${(v/1000).toFixed(0)}K`}
                />
                <Tooltip content={<CustomTooltip isCurrency />} />
                <Bar dataKey="revenue" name="Doanh thu" fill="url(#colorBar)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        {/* Top Doctors */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Bác sĩ có nhiều lịch hẹn nhất</div>
          </div>
          <div className="card-body">
            {(topDocs || []).length === 0 ? (
              <div className="empty-state"><p>Chưa có dữ liệu</p></div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {(topDocs || []).map((d, i) => (
                  <div key={d.dentist_id} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: '50%',
                      background: ['#fbbf24','#94a3b8','#cd7c2f'][i] || 'var(--bg-hover)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 12, fontWeight: 700, color: 'white', flexShrink: 0
                    }}>{i+1}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: 13, marginBottom: 4 }}>BS. {d.dentist?.full_name}</div>
                      <div style={{ height: 4, background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}>
                        <div style={{
                          height: '100%', borderRadius: 4,
                          background: 'linear-gradient(90deg, var(--primary), var(--accent))',
                          width: `${Math.min(100, (parseInt(d.appointment_count) / (parseInt(topDocs[0]?.appointment_count) || 1)) * 100)}%`,
                        }} />
                      </div>
                    </div>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary-light)', minWidth: 30, textAlign: 'right' }}>
                      {d.appointment_count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Paid Invoices */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Hóa đơn đã thanh toán gần đây</div>
          </div>
          <div className="table-wrapper">
            {(recentInvoices || []).length === 0 ? (
              <div className="empty-state"><p>Chưa có hóa đơn</p></div>
            ) : (
              <table className="data-table">
                <thead><tr><th>Bệnh nhân</th><th>Tổng tiền</th><th>Ngày</th></tr></thead>
                <tbody>
                  {(recentInvoices || []).slice(0, 8).map((inv) => (
                    <tr key={inv.id}>
                      <td>
                        <div style={{ fontWeight: 500, fontSize: 13 }}>{inv.patient?.full_name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{inv.invoice_code}</div>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--success)' }}>{formatCurrency(inv.total_amount)}</td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDate(inv.payment_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
