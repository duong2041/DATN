import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, ArrowUpRight, Info } from 'lucide-react'
const links = [['/gioi-thieu','Về DentCare'],['/bac-si','Đội ngũ bác sĩ'],['/co-so-vat-chat','Cơ sở vật chất']]
export default function AboutMenu({navigationOpen,onNavigate}) {
 const [open,setOpen]=useState(false), root=useRef(null), trigger=useRef(null), location=useLocation()
 useEffect(()=>setOpen(false),[location.pathname,location.search,navigationOpen])
 useEffect(()=>{if(!open)return;const outside=e=>{if(!root.current?.contains(e.target))setOpen(false)}, escape=e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}},[open])
 const desktop=e=>e.pointerType==='mouse'&&matchMedia('(min-width:1025px) and (hover:hover)').matches
 return <div className="about-nav" ref={root} onPointerEnter={e=>{if(desktop(e))setOpen(true)}} onPointerLeave={e=>{if(desktop(e))setOpen(false)}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
  <button ref={trigger} className={'services-trigger'+(links.some(([p])=>location.pathname.startsWith(p))?' active':'')} aria-expanded={open} aria-controls="about-dropdown" onClick={()=>setOpen(v=>!v)} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setOpen(true)}}}><span className="dc-nav-label"><Info size={21} aria-hidden="true"/>Giới thiệu</span><ChevronDown size={15}/></button>
  <div id="about-dropdown" className="about-dropdown" hidden={!open}><div>{links.map(([path,label])=><Link key={path} to={path} onClick={()=>{setOpen(false);onNavigate()}}>{label}<ArrowUpRight size={15}/></Link>)}</div></div>
 </div>
}
