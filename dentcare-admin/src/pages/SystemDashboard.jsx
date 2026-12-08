import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Activity, Bell, CalendarClock, Check, ClipboardList, Database, LayoutDashboard, RefreshCw, Send, Server, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react'
import api from '../lib/api'
import './system-dashboard.css'

const tabs = [
  ['overview', 'Tổng quan', 'dashboard', LayoutDashboard],
  ['settings', 'Cấu hình thông báo', 'settings', SlidersHorizontal],
  ['deliveries', 'Trạng thái gửi', 'deliveries', Send],
  ['audit', 'Nhật ký hoạt động', 'audit-logs', ClipboardList],
]

const formatTime = value => value ? new Date(value).toLocaleString('vi-VN') : 'Chưa ghi nhận'

function PolicyForm({ policy, busy, onSave }) {
  return <section className="system-console__surface">
    <div className="system-console__heading">
      <span className="system-console__icon"><CalendarClock size={22} aria-hidden="true" /></span>
      <div><h2>Chính sách nhắc lịch</h2><p>Đặt thời điểm gửi nhắc hẹn cho bệnh nhân.</p></div>
    </div>
    <form onSubmit={onSave}>
      <div className="system-console__fields">
        <label>Nhắc tái khám trước
          <span className="system-console__input"><input name="days" type="number" min="0" max="30" required defaultValue={policy.value.follow_up_days_before} /><span>ngày</span></span>
          <small>Từ 0 đến 30 ngày</small>
        </label>
        <label>Nhắc lịch khám trước
          <span className="system-console__input"><input name="hours" type="number" min="1" max="168" required defaultValue={policy.value.appointment_hours_before} /><span>giờ</span></span>
          <small>Từ 1 đến 168 giờ</small>
        </label>
      </div>
      <div className="system-console__footer">
        <span><Bell size={17} aria-hidden="true" /> Kênh của chính sách này là thông báo trong DentCare.</span>
        <button type="submit" className="system-console__primary" disabled={busy}><Check size={17} aria-hidden="true" />{busy ? 'Đang lưu…' : 'Lưu cấu hình'}</button>
      </div>
    </form>
  </section>
}

function Overview({ data }) {
  const metrics = [
    [Server, 'Backend API', data.api],
    [Database, 'Cơ sở dữ liệu', data.database],
    [Users, 'Tài khoản', data.accounts],
    [Bell, 'Tác vụ đang chờ', data.pending_jobs],
    [Activity, 'Lỗi cần xử lý', data.failed_deliveries],
  ]
  return <>
    <div className="system-console__metrics">
      {metrics.map(([Icon, label, value]) => <article className="system-console__metric" key={label}>
        <span className="system-console__icon"><Icon size={19} aria-hidden="true" /></span>
        <span>{label}</span><strong>{value}</strong>
      </article>)}
    </div>
    <section className="system-console__surface">
      <div className="system-console__heading">
        <span className="system-console__icon"><Activity size={22} aria-hidden="true" /></span>
        <div><h2>Tiến trình gửi thông báo</h2><p>Lần hoạt động gần nhất của worker.</p></div>
      </div>
      <dl className="system-console__details">
        <div><dt>Kênh gửi</dt><dd>{data.transport === 'in_app_only' ? 'Trong DentCare' : data.transport}</dd></div>
        <div><dt>Hoạt động gần nhất</dt><dd>{formatTime(data.worker?.at)}</dd></div>
      </dl>
      <div className="system-console__links"><Link to="/staff">Quản lý tài khoản</Link><Link to="/roles">Vai trò và quyền</Link></div>
    </section>
  </>
}

function Deliveries({ rows, onRetry }) {
  return <section className="system-console__surface">
    <h2>Nhật ký gửi</h2>
    {rows.length === 0 && <p className="system-console__empty">Chưa có lượt gửi.</p>}
    {rows.map(row => <article className="system-console__row" key={row.id}>
      <div><strong>#{row.id} · {row.channel}</strong><small>{row.attempts} lần thử · {row.error_code || row.receipt || 'Chưa có kết quả'}</small></div>
      <span className="system-console__status" data-failed={row.status === 'failed'}>{row.status}</span>
      {row.status === 'failed' && row.channel === 'push' && <button type="button" className="system-console__secondary" onClick={() => onRetry(row.id)}><RefreshCw size={16} aria-hidden="true" /> Thử lại</button>}
    </article>)}
  </section>
}

function Audit({ data }) {
  return <section className="system-console__surface">
    {[[ 'Nhật ký hệ thống', data.system ], [ 'Nhật ký phân quyền', data.rbac ]].map(([title, rows]) => <div className="system-console__log" key={title}>
      <h2>{title}</h2>
      {!rows?.length && <p className="system-console__empty">Chưa có hoạt động.</p>}
      {rows?.map(row => <article className="system-console__row" key={row.id}>
        <div><strong>{row.action}</strong><small>{row.target_type} #{row.target_id}{row.actor_id ? ' · Tài khoản #' + row.actor_id : ''}{row.outcome ? ' · ' + row.outcome : ''}</small></div>
        <time>{formatTime(row.createdAt || row.created_at)}</time>
      </article>)}
    </div>)}
  </section>
}

export default function SystemDashboard() {
  const [tab, setTab] = useState('overview')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const cache = useQueryClient()
  const endpoint = tabs.find(([key]) => key === tab)[2]
  const query = useQuery({
    queryKey: ['system', tab],
    queryFn: () => api.get('/system/' + endpoint).then(response => response.data.data),
    refetchInterval: tab === 'overview' ? 5000 : false,
  })
  const data = query.data

  function selectTab(key) {
    setError('')
    setMessage('')
    setTab(key)
  }

  async function save(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await api.patch('/system/settings', {
        revision: data[0].revision,
        follow_up_days_before: Number(fields.get('days')),
        appointment_hours_before: Number(fields.get('hours')),
      })
      await cache.invalidateQueries({ queryKey: ['system'] })
      setMessage('Đã lưu cấu hình nhắc lịch.')
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function retry(id) {
    setError('')
    setMessage('')
    try {
      await api.post('/system/deliveries/' + id + '/retry')
      await cache.invalidateQueries({ queryKey: ['system'] })
      setMessage('Đã đưa lượt gửi vào hàng đợi thử lại.')
    } catch (failure) {
      setError(failure.response?.data?.message || failure.message)
    }
  }

  return <div className="system-console">
    <header className="system-console__hero">
      <div><h1>Quản trị hệ thống</h1><p>Theo dõi vận hành, thiết lập nhắc lịch và tra cứu nhật ký DentCare.</p></div>
      <span className="system-console__emblem" aria-hidden="true"><ShieldCheck size={38} /></span>
    </header>
    <nav className="system-console__tabs" aria-label="Mục quản trị hệ thống">
      {tabs.map(([key, title, , Icon]) => <button type="button" key={key} aria-pressed={tab === key} onClick={() => selectTab(key)}><Icon size={19} aria-hidden="true" />{title}</button>)}
    </nav>
    {(error || query.error) && <p className="system-console__alert" role="alert">{error || query.error.message}</p>}
    {message && <p className="system-console__message" role="status">{message}</p>}
    {query.isPending && <p className="system-console__surface" role="status">Đang tải dữ liệu…</p>}
    {data && tab === 'overview' && <Overview data={data} />}
    {data && tab === 'settings' && (data[0] ? <PolicyForm key={data[0].revision} policy={data[0]} busy={busy} onSave={save} /> : <p className="system-console__surface">Chưa có chính sách nhắc lịch.</p>)}
    {data && tab === 'deliveries' && <Deliveries rows={data} onRetry={retry} />}
    {data && tab === 'audit' && <Audit data={data} />}
  </div>
}
