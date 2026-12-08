import { Link } from 'react-router-dom'
import { CalendarDays, CircleCheck } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { reportApi, appointmentApi } from '../lib/api'
import { formatCurrency, formatTime, appointmentStatusConfig } from '../lib/utils'
import {
  AreaChart, Area,  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts'

// ===== Stat Card =====
function StatCard({ icon, label, value, _sub, color = 'var(--primary)', change, changeLabel }) {
  return (
    <div className="stat-card" style={{ '--stat-color': color }}>
      <div className="stat-card-icon" >
        {icon}
      </div>
      <div className="stat-card-value">{value}</div>
      <div className="stat-card-label">{label}</div>
      {(change !== undefined || changeLabel) && (
        <div className={`stat-card-change ${change >= 0 ? 'up' : 'down'}`}>
          {change !== undefined && <span>{change >= 0 ? '↑' : '↓'}</span>}
          <span>{changeLabel || `${Math.abs(change)}%`}</span>
        </div>
      )}
    </div>
  )
}

// ===== Custom Tooltip for charts =====
const CustomTooltip = ({ active, payload, label, isCurrency }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border)',
      borderRadius: 8, padding: '10px 14px', fontSize: 13,
    }}>
      <p style={{ color: 'var(--text-muted)', marginBottom: 4 }}>{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ color: entry.color, fontWeight: 600 }}>
          {isCurrency ? formatCurrency(entry.value) : entry.value.toLocaleString('vi-VN')}
        </p>
      ))}
    </div>
  )
}

const CLINIC_TIME_ZONE = 'Asia/Ho_Chi_Minh'
const MONTH_NAMES = ['T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12']
const STATUS_COLORS = {
  pending: '#f59e0b', confirmed: '#6366f1', checked_in: '#14b8a6', in_progress: '#0ea5e9',
  completed: '#10b981', cancelled: '#ef4444', no_show: '#64748b'
}
const STATUS_LABELS = {
  pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', checked_in: 'Đã đến', in_progress: 'Đang khám',
  completed: 'Hoàn thành', cancelled: 'Đã hủy', no_show: 'Không đến'
}

function PanelState({loading,error,retry}) {return <div className="dc-panel-state" role={error?'alert':'status'}>{loading?<><div className="spinner"/>Đang tải dữ liệu…</>:<>Không tải được dữ liệu.<button className="btn btn-secondary btn-sm" onClick={()=>retry()}>Thử lại</button></>}</div>}

export default function DashboardPage() {
  const year = Number(new Intl.DateTimeFormat('en',{timeZone:CLINIC_TIME_ZONE,year:'numeric'}).format(new Date()))
  const { data: dashData, isLoading: loadingDash, error: dashboardError, refetch: retryDashboard } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => reportApi.getDashboard().then((r) => r.data.data),
  })

  const { data: revenueData, isLoading: revenueLoading, error: revenueError, refetch: retryRevenue } = useQuery({
    queryKey: ['revenue', 'monthly', year],
    queryFn: () => reportApi.getRevenue({ period: 'monthly', year }).then((r) => r.data.data),
  })

  const { data: aptStats, isLoading: statsLoading, error: statsError, refetch: retryStats } = useQuery({
    queryKey: ['appointment-stats'],
    queryFn: () => reportApi.getAppointmentStats({}).then((r) => r.data.data),
  })

  const { data: topDoctors, isLoading: doctorsLoading, error: doctorsError, refetch: retryDoctors } = useQuery({
    queryKey: ['top-doctors'],
    queryFn: () => reportApi.getTopDoctors({ limit: 5 }).then((r) => r.data.data),
  })

  const { data: todayApts, isLoading: appointmentsLoading, error: appointmentsError, refetch: retryAppointments } = useQuery({
    queryKey: ['today-appointments'],
    queryFn: () => appointmentApi.getToday().then((r) => r.data.data),
  })

  // Format revenue data for chart
  const chartRevenue = Array.from({ length: 12 }, (_, i) => {
    const monthData = revenueData?.find((d) => parseInt(d.period) === i + 1)
    return {
      month: MONTH_NAMES[i],
      revenue: monthData ? parseFloat(monthData.total_revenue) : 0,
      count: monthData ? parseInt(monthData.invoice_count) : 0,
    }
  })

  // Format appointment stats for pie
  const pieData = (aptStats?.stats || []).map((s) => ({
    name: STATUS_LABELS[s.status] || s.status,
    value: parseInt(s.count),
    color: STATUS_COLORS[s.status] || '#94a3b8',
  }))

  if (loadingDash) {
    return (
      <div className="loading-overlay">
        <div className="spinner spinner-lg" />
        <span>Đang tải dữ liệu...</span>
      </div>
    )
  }

  if (dashboardError) return <div className="card dc-panel-state" role="alert">Không tải được số liệu Dashboard. <button className="btn btn-secondary" onClick={()=>retryDashboard()}>Thử lại</button></div>
  const stats = dashData || {}

  return (
    <div>
      <div className="dc-dashboard-intro"><div><div className="dc-eyebrow">DENTCARE · TỔNG QUAN</div><h1>Tổng quan phòng khám</h1><p>Theo dõi lịch khám và hoạt động phòng khám tại một nơi.</p></div><div className="dc-dashboard-date"><CalendarDays size={16}/>{new Intl.DateTimeFormat('vi-VN',{timeZone:CLINIC_TIME_ZONE,weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date())}</div></div>
      {/* ===== Stat Cards ===== */}
      <div className="dc-stat-grid">
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>}
          label="Tổng bệnh nhân"
          value={stats.total_patients?.toLocaleString('vi-VN') || '0'}
          color="var(--primary)" changeLabel="Hồ sơ trong hệ thống"
        />
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>}
          label="Lịch hẹn hôm nay"
          value={stats.today_appointments || '0'}
          color="var(--accent)"
          changeLabel={`${stats.completed_today || 0} hoàn thành`}
        />
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
          label="Doanh thu tháng"
          value={formatCurrency(stats.monthly_revenue)}
          color="var(--success)" changeLabel="Theo thanh toán thực tế"
        />
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--warning)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
          label="Chờ xác nhận"
          value={stats.pending_appointments || '0'}
          color="var(--warning)"
          changeLabel="Toàn bộ lịch hẹn đang chờ"
        />
        <StatCard icon={<CircleCheck size={22} color="#7060b8"/>} label="Hoàn thành hôm nay" value={stats.completed_today ?? 0} color="#7060b8" changeLabel="Lịch khám đã hoàn thành"/>
      </div>

      {/* ===== Charts Row ===== */}
      <div className="dc-dashboard-charts">
        {/* Revenue Chart */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Doanh thu theo tháng</div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Năm {year}</span>
          </div>
          <div className="card-body" style={{ paddingTop: 8 }}>
            <div className="chart-container">
              {revenueLoading || revenueError ? <PanelState loading={revenueLoading} error={revenueError} retry={retryRevenue}/> : !revenueData?.length ? <div className="dc-panel-state">Chưa có doanh thu trong năm {year}.</div> : <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartRevenue} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8edf4" />
                  <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false}
                    tickFormatter={(v) => v >= 1000000 ? `${(v/1000000).toFixed(0)}M` : `${(v/1000).toFixed(0)}K`}
                  />
                  <Tooltip content={<CustomTooltip isCurrency />} />
                  <Area type="monotone" dataKey="revenue" stroke="#0ea5e9" strokeWidth={2} fill="url(#colorRevenue)" dot={false} activeDot={{ r: 5, fill: '#0ea5e9' }} />
                </AreaChart>
              </ResponsiveContainer>}
            </div>
          </div>
        </div>

        {/* Appointment Status Pie */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Thống kê lịch hẹn</div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Toàn bộ · {aptStats?.total ?? '—'} lịch</span>
          </div>
          <div className="card-body" style={{ paddingTop: 8 }}>
            <div className="chart-container">
              {statsLoading || statsError ? <PanelState loading={statsLoading} error={statsError} retry={retryStats}/> : pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                      paddingAngle={3} dataKey="value" label={false}
                      labelLine={false}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Legend
                      formatter={(value, entry) => <span style={{ color: 'var(--text-secondary)', fontSize: 11 }}>{value} · {entry.payload?.value}</span>}
                    />
                    <Tooltip contentStyle={{background:'#fff',border:'1px solid #e4eaf2',borderRadius:10,color:'#21344a'}} itemStyle={{color:'#21344a'}} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  </div>
                  <p>Chưa có dữ liệu</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ===== Bottom Row ===== */}
      <div className="dc-dashboard-bottom">
        {/* Today appointments */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Lịch hẹn hôm nay</div>
            <Link className="dc-panel-link" to="/appointments">Xem tất cả →</Link>
          </div>
          <div className="table-wrapper">
            {appointmentsLoading || appointmentsError ? <PanelState loading={appointmentsLoading} error={appointmentsError} retry={retryAppointments}/> : todayApts?.length > 0 ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Bệnh nhân</th>
                    <th>Giờ</th>
                    <th>Bác sĩ</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {todayApts.slice(0, 8).map((apt) => {
                    const cfg = appointmentStatusConfig[apt.status] || { label: apt.status, class: 'badge-neutral' }
                    return (
                      <tr key={apt.id}>
                        <td>
                          <div style={{ fontWeight: 500 }}>{apt.patient?.full_name || '—'}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{apt.patient?.phone}</div>
                        </td>
                        <td style={{ fontWeight: 600, color: 'var(--primary-light)' }}>{formatTime(apt.start_time)}</td>
                        <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{apt.dentist?.full_name}</td>
                        <td><span className={`badge ${cfg.class}`}>{cfg.label}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ) : (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                </div>
                <p>Không có lịch hẹn hôm nay</p>
              </div>
            )}
          </div>
        </div>

        {/* Top doctors */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Bác sĩ có nhiều lịch hoàn thành</div>
          </div>
          <div className="card-body" style={{ paddingTop: 8 }}>
            {doctorsLoading || doctorsError ? <PanelState loading={doctorsLoading} error={doctorsError} retry={retryDoctors}/> : topDoctors?.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {topDoctors.map((d, i) => (
                  <div key={d.dentist_id} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: '50%',
                      background: '#e8f5f1',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 13, fontWeight: 700, color: '#087f79', flexShrink: 0,
                    }}>
                      {i + 1}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{d.dentist?.full_name}</div>
                      <div style={{ height: 4, background: '#e9eff4', borderRadius: 4, marginTop: 6 }}>
                        <div style={{
                          height: '100%',
                          background: 'linear-gradient(90deg, var(--primary), var(--accent))',
                          borderRadius: 4,
                          width: `${Math.min(100, (parseInt(d.appointment_count) / (parseInt(topDoctors[0]?.appointment_count) || 1)) * 100)}%`,
                          transition: 'width 0.8s',
                        }} />
                      </div>
                    </div>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary-light)' }}>
                      {d.appointment_count}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state"><p>Chưa có dữ liệu</p></div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
