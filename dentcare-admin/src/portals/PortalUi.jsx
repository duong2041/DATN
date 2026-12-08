import { useEffect, useEffectEvent, useRef } from 'react'
import { FileText, X } from 'lucide-react'
import { labels } from './portal-shared'

export function State({query,children}) {
 if(query.isPending)return <div className="portal-state" role="status"><div className="spinner"/>Đang tải dữ liệu…</div>
 if(query.isError)return <div className="portal-state" role="alert"><h3>Không thể tải dữ liệu</h3><p>{query.error.response?.data?.message||'Kiểm tra kết nối và thử lại.'}</p><button className="btn btn-primary" onClick={()=>query.refetch()}>Thử lại</button></div>
 return children
}
export function Badge({value}){return <span className={'portal-badge '+value}>{labels[value]||value}</span>}
export function Empty({text='Chưa có dữ liệu phù hợp'}){return <div className="portal-state"><FileText size={30}/><p>{text}</p></div>}
export function Modal({title,onClose,children}) {
 const modal=useRef(null)
 const closeFromKeyboard=useEffectEvent(()=>onClose())
 useEffect(()=>{
  const previous=document.activeElement
  const dialog=modal.current
  const handler=event=>{
   if(event.key==='Escape')closeFromKeyboard()
   if(event.key==='Tab'){
    const items=[...dialog.querySelectorAll('button,input,select,textarea,a[href]')].filter(item=>!item.disabled&&item.tabIndex>=0&&item.getClientRects().length>0)
    const first=items[0],last=items.at(-1)
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
   }
  }
  document.addEventListener('keydown',handler)
  dialog.querySelector('button')?.focus({preventScroll:true})
  return ()=>{
   document.removeEventListener('keydown',handler)
   if(previous?.isConnected)previous.focus({preventScroll:true})
  }
 },[])
 return <div className="portal-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section ref={modal} role="dialog" aria-modal="true" aria-label={title} className="portal-modal"><div className="portal-modal-head"><h2>{title}</h2><button type="button" className="btn btn-ghost" aria-label="Đóng" onClick={onClose}><X size={20}/></button></div>{children}</section></div>
}
export function Table({heads,children}){return <div className="portal-table"><table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>}
export function Pager({meta,page,setPage}){return meta?.totalPages>1&&<div className="portal-pager"><span>{meta.total} kết quả · Trang {page}/{meta.totalPages}</span><button type="button" className="btn btn-secondary" disabled={page<=1} onClick={()=>setPage(page-1)}>Trước</button><button type="button" className="btn btn-secondary" disabled={page>=meta.totalPages} onClick={()=>setPage(page+1)}>Sau</button></div>}
