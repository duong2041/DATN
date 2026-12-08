import { useEffect, useRef, useState } from 'react'
import { mediaUrl } from './api'
import { Link } from 'react-router-dom'
import { UserRound, ImageIcon, ArrowRight, X, ChevronLeft, ChevronRight } from 'lucide-react'
export function Portrait({doctor,large=false}) {
 const [failed,setFailed]=useState(false)
 useEffect(()=>setFailed(false),[doctor.avatar_url])
 return <div className={'portrait'+(large?' portrait-large':'')}>{doctor.avatar_url&&!failed?<img src={mediaUrl(doctor.avatar_url)} alt={'Bác sĩ '+doctor.full_name} loading="lazy" onError={()=>setFailed(true)}/>:<div className="portrait-placeholder"><UserRound size={large?96:68} strokeWidth={1}/><span>Ảnh chân dung đang cập nhật</span></div>}</div>
}
export function SectionHeading({eyebrow,title,children}) {return <div className="section-heading"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{children&&<p>{children}</p>}</div>}
export function BookingCTA({doctor}) {return <section className="cta"><div><h2>{doctor?'Đặt lịch với bác sĩ '+doctor.full_name:'Chủ động chăm sóc nụ cười của bạn'}</h2><p>Chọn bác sĩ và khung giờ còn trống. Theo dõi xác nhận trong tài khoản của bạn.</p></div><Link className="button white" to={'/dat-lich'+(doctor?'?doctor='+doctor.id:'')}>Đặt lịch khám <ArrowRight size={18}/></Link></section>}
export function PhotoPlaceholder({label}) {return <div className="photo-placeholder"><ImageIcon size={38} strokeWidth={1}/><span>{label || 'Hình ảnh đang được cập nhật'}</span></div>}
export function Gallery({images=[],emptyText='Chưa có hình ảnh được cung cấp.'}) {
 const [index,setIndex]=useState(null),dialog=useRef(null),opener=useRef(null)
 const close=()=>{dialog.current?.close();setIndex(null);opener.current?.focus()}
 useEffect(()=>{if(index===null)return;const node=dialog.current;node.showModal();const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{node.close();document.body.style.overflow=old}},[index===null])
 const change=delta=>setIndex(v=>(v+delta+images.length)%images.length)
 return <>{images.length?<div className="photo-gallery">{images.map((photo,i)=><button key={photo.src} className="gallery-thumb" onClick={e=>{opener.current=e.currentTarget;setIndex(i)}}><img src={photo.src} alt={photo.alt} loading="lazy"/><span>{photo.alt}</span></button>)}</div>:<div className="gallery-empty"><PhotoPlaceholder/><p>{emptyText}</p></div>}
 {index!==null&&images[index]&&<dialog ref={dialog} className="photo-dialog" aria-label="Xem ảnh lớn" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}} onKeyDown={e=>{if(e.key==='ArrowRight'){e.preventDefault();change(1)}if(e.key==='ArrowLeft'){e.preventDefault();change(-1)}}}><button className="gallery-close" aria-label="Đóng ảnh" onClick={close}><X/></button><img src={images[index].src} alt={images[index].alt}/><div className="gallery-controls"><button aria-label="Ảnh trước" onClick={()=>change(-1)} disabled={images.length<2}><ChevronLeft/></button><p>{images[index].alt}<small>{index+1} / {images.length}</small></p><button aria-label="Ảnh tiếp theo" onClick={()=>change(1)} disabled={images.length<2}><ChevronRight/></button></div></dialog>}
 </>
}
