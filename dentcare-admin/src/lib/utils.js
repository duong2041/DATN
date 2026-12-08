// ===== Utility Helpers =====

/**
 * Format số tiền VND
 */
export const formatCurrency = (amount) => {
  if (amount === null || amount === undefined) return '0 ₫'
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)
}

/**
 * Format ngày dd/MM/yyyy
 */
export const formatDate = (dateStr) => {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })
}

/**
 * Format ngày giờ
 */
export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
}

/**
 * Format giờ HH:mm
 */
export const formatTime = (timeStr) => {
  if (!timeStr) return '—'
  return timeStr.slice(0, 5)
}

/**
 * Lấy initials từ tên
 */
export const getInitials = (name) => {
  if (!name) return '?'
  const parts = name.trim().split(' ')
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/**
 * Trạng thái lịch hẹn → badge config
 */
export const appointmentStatusConfig = {
  pending: { label: 'Chờ xác nhận', class: 'badge-warning' },
  confirmed: { label: 'Đã xác nhận', class: 'badge-info' },
  checked_in: { label: 'Đã đến', class: 'badge-info' },
  in_progress: { label: 'Đang khám', class: 'badge-primary' },
  completed: { label: 'Hoàn thành', class: 'badge-success' },
  cancelled: { label: 'Đã hủy', class: 'badge-danger' },
  no_show: { label: 'Không đến', class: 'badge-neutral' },
}

/**
 * Trạng thái hóa đơn → badge config
 */
export const invoiceStatusConfig = {
  unpaid: { label: 'Chưa thanh toán', class: 'badge-warning' },
  partial: { label: 'Thanh toán 1 phần', class: 'badge-info' },
  paid: { label: 'Đã thanh toán', class: 'badge-success' },
  cancelled: { label: 'Đã hủy', class: 'badge-danger' },
}

/**
 * Giới tính → label
 */
export const genderLabel = { male: 'Nam', female: 'Nữ', other: 'Khác' }

/**
 * Màu avatar ngẫu nhiên ổn định theo id
 */
const AVATAR_COLORS = ['#0ea5e9', '#06b6d4', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#8b5cf6']
export const getAvatarColor = (id) => AVATAR_COLORS[(id || 0) % AVATAR_COLORS.length]

/**
 * Số trang hiển thị
 */
export const getPageNumbers = (current, total) => {
  const delta = 2
  const range = []
  for (let i = Math.max(2, current - delta); i <= Math.min(total - 1, current + delta); i++) {
    range.push(i)
  }
  if (current - delta > 2) range.unshift('...')
  if (current + delta < total - 1) range.push('...')
  if (total > 1) range.unshift(1)
  if (total > 1) range.push(total)
  return [...new Set(range)]
}

/**
 * Debounce hook helper
 */
export const debounce = (fn, delay) => {
  let timer
  return (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

export const clinicDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
