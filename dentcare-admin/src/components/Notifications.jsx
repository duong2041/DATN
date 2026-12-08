import './notifications.css'
import { Bell, CalendarDays, Check, CheckCheck, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { notificationApi } from '../lib/api'
import useAuthStore from '../stores/authStore'
import { formatDateTime } from '../lib/utils'

export default function Notifications() {
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const userId = useAuthStore(state => state.user?.id)
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['notifications', userId, page],
    queryFn: () => notificationApi.getAll({ page, limit: 10 }).then(r => r.data),
    enabled: !!userId,
    refetchInterval: 5000,
  })
  const { mutate, isPending } = useMutation({
    mutationFn: id => id ? notificationApi.markRead(id) : notificationApi.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications', userId] }),
    onError: error => toast.error(error.response?.data?.message || 'Không thể cập nhật thông báo'),
  })
  const unreadCount = data?.data?.unreadCount ?? 0
  const items = data?.data?.notifications ?? []
  const totalPages = Math.max(1, data?.meta?.totalPages ?? 1)

  return <>
    <button type="button" className="header-btn" data-tooltip="Thông báo" aria-label="Thông báo" onClick={() => setOpen(true)} style={{ position: 'relative' }}>
      <Bell size={18} aria-hidden="true" />
      {unreadCount > 0 && <span className="notification-dot" />}
    </button>

    {open && <div className="modal-overlay" onClick={() => setOpen(false)}>
      <div className="modal notification-dialog" role="dialog" aria-modal="true" aria-labelledby="notification-heading" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}>
        <header className="notification-heading">
          <span className="notification-icon" aria-hidden="true"><Bell size={21} /></span>
          <div className="notification-heading-text">
            <h3 id="notification-heading">Thông báo</h3>
            <p>{unreadCount ? unreadCount + ' chưa đọc' : 'Bạn đã đọc hết thông báo'}</p>
          </div>
          <button autoFocus type="button" className="notification-close" aria-label="Đóng thông báo" onClick={() => setOpen(false)}><X size={20} /></button>
        </header>

        {unreadCount > 0 && <div className="notification-toolbar">
          <button type="button" className="notification-read" disabled={isPending} onClick={() => mutate(null)}>
            <CheckCheck size={16} aria-hidden="true" /> Đánh dấu tất cả đã đọc
          </button>
        </div>}

        <div className="notification-items" aria-busy={isLoading}>
          {isLoading ? <p className="notification-empty">Đang tải thông báo…</p> : !items.length ? <p className="notification-empty">Chưa có thông báo.</p> : items.map(item => {
            const Icon = item.reference_type === 'appointment' ? CalendarDays : Bell
            return <article className={'notification-item' + (item.is_read ? '' : ' is-unread')} key={item.id}>
              <span className="notification-icon" aria-hidden="true"><Icon size={17} /></span>
              <div className="notification-copy">
                <h4>{item.title}</h4>
                <p>{item.message}</p>
                <small>{formatDateTime(item.createdAt || item.created_at)}</small>
              </div>
              {!item.is_read && <button type="button" className="notification-mark" aria-label={'Đánh dấu đã đọc: ' + item.title} title="Đánh dấu đã đọc" disabled={isPending} onClick={() => mutate(item.id)}><Check size={17} /></button>}
            </article>
          })}
        </div>

        {totalPages > 1 && <footer className="notification-pagination">
          <button type="button" className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} aria-hidden="true" /> Trước</button>
          <span>Trang {page} / {totalPages}</span>
          <button type="button" className="btn btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Sau <ChevronRight size={16} aria-hidden="true" /></button>
        </footer>}
      </div>
    </div>}
  </>
}