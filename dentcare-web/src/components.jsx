import { Inbox, CircleAlert, CircleCheck, ChevronLeft, ChevronRight } from 'lucide-react'
export function Title({ eyebrow = 'DENTCARE · CHĂM SÓC NỤ CƯỜI', title, children }) {
 return <div className="page-title"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{children && <p>{children}</p>}</div>
}
export function State({ query, empty, children, emptyMessage = 'Chưa có thông tin để hiển thị.' }) {
 if(query.loading)return <div className="state state-loading" role="status"><span className="spinner"/><strong>Đang tải thông tin</strong><p>Vui lòng chờ trong giây lát.</p></div>
 if(query.error)return <div className="state error" role="alert"><span className="state-icon"><CircleAlert size={28}/></span><h2>Chưa thể tải thông tin</h2><p>{query.error}</p><button type="button" className="button secondary" onClick={query.reload}>Thử lại</button></div>
 if(empty)return <div className="state state-empty"><span className="state-icon"><Inbox size={28} strokeWidth={1.5}/></span><h2>Chưa có nội dung</h2><p>{emptyMessage}</p></div>
 return children
}
export function Notice({error,message}) {
 if(!error&&!message)return null
 const Icon=error?CircleAlert:CircleCheck
 return <div className={'alert '+(error?'error':'success')} role={error?'alert':'status'}><Icon size={19} aria-hidden="true"/><span>{error||message}</span></div>
}
export function Pager({ query, page, setPage }) {
 const total=query.data?.meta?.totalPages||1
 return total>1&&<nav className="pager" aria-label="Phân trang"><button type="button" aria-label="Trang trước" disabled={page<=1} onClick={()=>setPage(page-1)}><ChevronLeft size={17}/>Trước</button><span>Trang <strong>{page}</strong> / {total}</span><button type="button" aria-label="Trang sau" disabled={page>=total} onClick={()=>setPage(page+1)}>Sau<ChevronRight size={17}/></button></nav>
}
