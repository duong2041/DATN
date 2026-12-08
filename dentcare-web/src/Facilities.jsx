import { cloneElement, useEffect, useRef, useState } from 'react'
import { Building2, ImageOff, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { facilities as configuredAreas } from './data/facilities'
import { Title } from './components'
import { BookingCTA } from './presentation'
import './facilities.css'

// THÊM ẢNH TẠI ĐÂY: thêm nhiều thẻ <img> trong [] của khu vực tương ứng.
// Bỏ dấu // ở ví dụ sau khi đặt ảnh thật đúng đường dẫn.
// Ảnh đầu tiên là ảnh bìa; mọi ảnh đều xem được trong gallery.
const areaPhotos = {
 overview: [
   <img key="tong-quan-1" src="/images/facilities/overview/tong-quan.png" alt="Tổng quan phòng khám DentCare" />,
 ],
 reception: [
    <img
    key="le-tan-1"
    src="/images/facilities/reception/le-tan.png"
    alt="Khu vực lễ tân DentCare"
  />,

 ],
 treatment: [
   <img key="dieu-tri-1" 
   src="/images/facilities/treatment/phong-kham.png" 
   alt="Phòng khám và điều trị DentCare" 
   />,
 ],
 equipment: [
  // <img key="thiet-bi-1" src="/images/facilities/equipment/01-thiet-bi.jpg" alt="Trang thiết bị nha khoa DentCare" />,
 ],
 sterilization: [
   <img key="vo-trung-1" 
   src="/images/facilities/sterilization/vo-trung.png" 
   alt="Khu vực vô trùng DentCare" 
   />,
 ],
}
const facilities = configuredAreas.map(area => ({
 ...area,
 images: areaPhotos[area.id].map((photo, index) => ({
  id: photo.key || area.id + '-' + index,
  url: photo.props.src,
  caption: photo.props.alt || area.name,
  photo,
 })),
}))
function FacilityPhoto({src,alt,retry=true,photo}){
 const [failed,setFailed]=useState(false)
 return src&&!failed?(photo?cloneElement(photo,{loading:"lazy",onError:()=>setFailed(true)}):<img src={src} alt={alt} loading="lazy" onError={()=>setFailed(true)}/>):<div className="fc-photo-empty"><ImageOff size={40} strokeWidth={1}/><span>{src?'Hình ảnh tạm thời không khả dụng':'Hình ảnh đang được cập nhật'}</span>{src&&retry&&<button className="text-button" onClick={()=>setFailed(false)}>Thử lại ảnh</button>}</div>
}
function FacilityGallery({images,name}){
 const [index,setIndex]=useState(null),dialog=useRef(null),opener=useRef(null)
 const close=()=>{dialog.current?.close();setIndex(null);opener.current?.focus()}
 useEffect(()=>{if(index===null)return;const node=dialog.current,old=document.body.style.overflow;node.showModal();document.body.style.overflow='hidden';return()=>{node.close();document.body.style.overflow=old}},[index===null])
 const open=(i,e)=>{opener.current=e.currentTarget;setIndex(i)},change=delta=>setIndex(i=>(i+delta+images.length)%images.length)
 if(!images.length)return null
 return <><button className="fc-cover" onClick={e=>open(0,e)} aria-label={"Xem ảnh lớn "+name}><FacilityPhoto photo={images[0].photo} src={images[0].url} alt={images[0].caption||name} retry={false}/></button>{index!==null&&<dialog className="fc-lightbox" ref={dialog} aria-label={'Bộ ảnh '+name} onClose={()=>setIndex(null)} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();close()}if(e.key==='ArrowLeft'){e.preventDefault();change(-1)}if(e.key==='ArrowRight'){e.preventDefault();change(1)}}}><button className="fc-lightbox-close" aria-label="Đóng bộ ảnh" onClick={close}><X/></button><div className="fc-lightbox-image"><FacilityPhoto photo={images[index].photo} key={images[index].id} src={images[index].url} alt={images[index].caption||name}/></div><div className="fc-lightbox-controls"><button aria-label="Ảnh trước" disabled={images.length<2} onClick={()=>change(-1)}><ChevronLeft/></button><p>{images[index].caption||name}<small>{index+1} / {images.length}</small></p><button aria-label="Ảnh tiếp theo" disabled={images.length<2} onClick={()=>change(1)}><ChevronRight/></button></div></dialog>}</>
}
export default function Facilities(){
 const [category,setCategory]=useState('')
 const filtered=facilities.filter(area=>!category||area.id===category)
 return <><section className="fc-hero"><div><Title eyebrow="KHÔNG GIAN DENTCARE" title="Cơ sở vật chất">Khám phá không gian thăm khám và những khu vực tại phòng khám DentCare.</Title><div className="fc-hero-note"><Building2 size={22}/><p>Góc nhìn thực tế về không gian chăm sóc tại DentCare.</p></div></div><div className="fc-hero-mark" aria-hidden="true"><Building2 size={86} strokeWidth={1}/><span>KHÔNG GIAN CHĂM SÓC</span><strong>Một góc nhìn<br/>về DentCare.</strong></div></section>
 <div className="fc-heading"><div><span className="eyebrow">KHÁM PHÁ KHÔNG GIAN</span><h2>Các khu vực của phòng khám</h2></div><span className="fc-total">{filtered.length} khu vực</span></div>
 <nav className="fc-filters" aria-label="Lọc khu vực"><button className={!category?'active':''} aria-pressed={!category} onClick={()=>setCategory('')}>Tất cả khu vực</button>{facilities.map(area=><button key={area.id} className={category===area.id?'active':''} aria-pressed={category===area.id} onClick={()=>setCategory(area.id)}>{area.name}</button>)}</nav>
 <div className="fc-areas">{filtered.map(area=><article className="fc-area" key={area.id} data-area-id={area.id}>
 <div className="fc-area-photo"><FacilityGallery images={area.images} name={area.name}/>{!area.images.length&&<FacilityPhoto alt={area.name}/>}<span className="fc-number">{String(facilities.indexOf(area)+1).padStart(2,'0')} / DENTCARE</span></div>
 <div className="fc-area-content"><span className="eyebrow">{area.name}</span><h2>{area.title}</h2><p className="fc-description">{area.description}</p>{!area.images.length&&<p className="fc-photo-note">Bộ ảnh khu vực đang được cập nhật.</p>}</div>
 </article>)}</div><BookingCTA/></>
}