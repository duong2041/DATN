const BASE = import.meta.env.VITE_API_URL || '/api'
const KEY = 'dentcare-public-session'
export const session = {
  get: () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } },
  set: value => localStorage.setItem(KEY, JSON.stringify(value)),
  clear: () => localStorage.removeItem(KEY),
}
let refreshing
export async function api(path, options = {}, retry = true) {
  const tokens = session.get()
  const response = await fetch(BASE + path, { ...options, signal: options.signal || AbortSignal.timeout(15000), headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(tokens?.accessToken ? { Authorization: `Bearer ${tokens.accessToken}` } : {}), ...options.headers }, body: options.body ? JSON.stringify(options.body) : undefined })
  let payload; try { payload = await response.json() } catch { throw Error('Không thể kết nối máy chủ. Vui lòng thử lại sau.') }
  if (response.status === 401 && payload.code === 'TOKEN_EXPIRED' && retry && tokens?.refreshToken) {
    refreshing ||= fetch(BASE + '/auth/refresh-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: tokens.refreshToken }), signal: AbortSignal.timeout(15000) }).then(async r => { const result = await r.json(); if (!r.ok) throw Error(result.message); session.set(result.data) }).finally(() => { refreshing = null })
    try { await refreshing; return api(path, options, false) } catch { session.clear(); window.dispatchEvent(new Event('session-expired')); throw Error('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.') }
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) { session.clear(); window.dispatchEvent(new Event('session-expired')) }
    throw Error(payload.message || 'Không thể xử lý yêu cầu')
  }
  return payload
}
export const money = n => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(n || 0))
export const date = value => value ? new Date(value).toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'}) : 'Chưa cập nhật'
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
export const statusText = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', checked_in: 'Đã đến', in_progress: 'Đang khám', completed: 'Hoàn thành', cancelled: 'Đã hủy', no_show: 'Không đến', unpaid: 'Chưa thanh toán', partial: 'Thanh toán một phần', paid: 'Đã thanh toán', refunded: 'Đã hoàn tiền', draft: 'Đang cập nhật' }

export function mediaUrl(value) { if(!value)return ''; const base=new URL(BASE,window.location.origin);return new URL(value,base.origin).href }
