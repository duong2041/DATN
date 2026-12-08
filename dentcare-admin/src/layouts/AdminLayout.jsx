import { useEffect, useState } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import { LayoutDashboard, CalendarDays, Users, FileHeart, Receipt, ChartNoAxesCombined, Stethoscope, Clock3, Pill, LogOut, Menu, ChevronDown, PanelLeftClose, PanelLeftOpen, Search, X, Smile, ShieldCheck } from 'lucide-react'
import { toast } from 'react-hot-toast'
import useAuthStore from '../stores/authStore'
import { getInitials } from '../lib/utils'
import { canVisit, roleTitle } from '../lib/permissions'
import Notifications from '../components/Notifications'
import './admin-preview.css'

const groups = [
 {label:'Hệ thống & chăm sóc',items:[{path:'/system',label:'System Admin',icon:ShieldCheck},{path:'/follow-ups',label:'Theo dõi tái khám',icon:CalendarDays}]},
 { label: 'Tổng quan', items: [{path:'/dashboard',label:'Dashboard',icon:LayoutDashboard},{path:'/reports',label:'Báo cáo & thống kê',icon:ChartNoAxesCombined}] },
 { label: 'Quản lý phòng khám', items: [{path:'/services',label:'Dịch vụ & chuyên khoa',icon:Stethoscope},{path:'/schedules',label:'Lịch làm việc',icon:Clock3},{path:'/appointments',label:'Lịch hẹn',icon:CalendarDays}] },
 { label: 'Khám chữa bệnh', items: [{path:'/patients',label:'Bệnh nhân',icon:Users},{path:'/medical-records',label:'Hồ sơ bệnh án',icon:FileHeart},{path:'/medicines',label:'Thuốc',icon:Pill}] },
 { label: 'Tài chính', items: [{path:'/invoices',label:'Hóa đơn & thanh toán',icon:Receipt}] },
 { label: 'Quản trị hệ thống', items: [{path:'/staff',label:'Tài khoản nhân viên',icon:Users},{path:'/customer-accounts',label:'Tài khoản khách hàng',icon:Users},{path:'/roles',label:'Vai trò & Phân quyền',icon:ShieldCheck}] },
]
const normalizeSearch = value => value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim()
const titles = {'/system':'System Admin','/follow-ups':'Theo dõi tái khám','/roles':'Vai trò & Phân quyền','/access-denied':'Quyền truy cập','/dashboard':'Tổng quan phòng khám','/reports':'Báo cáo & thống kê','/services':'Dịch vụ & chuyên khoa','/schedules':'Lịch làm việc','/appointments':'Lịch hẹn','/patients':'Bệnh nhân','/medical-records':'Hồ sơ bệnh án','/medicines':'Thuốc','/invoices':'Hóa đơn & thanh toán','/staff':'Tài khoản nhân viên','/customer-accounts':'Tài khoản khách hàng'}

export default function AdminLayout({ children }) {
 const {user,logout}=useAuthStore()
 const location=useLocation()
 const [collapsed,setCollapsed]=useState(false)
 const [mobileOpen,setMobileOpen]=useState(false)
 const [isMobile,setIsMobile]=useState(()=>window.matchMedia('(max-width: 768px)').matches)
 const [closed,setClosed]=useState({})
 const [search,setSearch]=useState('')
 const [searchOpen,setSearchOpen]=useState(false)
 const visible=groups.map(g=>({...g,items:g.items.filter(i=>canVisit(user,i.path))})).filter(g=>g.items.length)
 const matches=visible.flatMap(g=>g.items).filter(i=>normalizeSearch(i.label).includes(normalizeSearch(search)))
 useEffect(() => {
  const media = window.matchMedia('(max-width: 768px)')
  const resize = () => { setIsMobile(media.matches); if (media.matches) setCollapsed(false); else setMobileOpen(false) }
  media.addEventListener('change', resize)
  return () => media.removeEventListener('change', resize)
 }, [])
 const toggle=()=>{if(window.matchMedia('(max-width: 768px)').matches){setCollapsed(false);setMobileOpen(v=>!v)}else setCollapsed(v=>!v)}
 const navigate=()=>{setMobileOpen(false);setSearchOpen(false);setSearch('')}
 const signOut=async()=>{await logout();toast.success('Đã đăng xuất');window.location.href='/login'}
 return <div className="admin-layout dc-shell" onKeyDown={e=>{if(e.key==='Escape'){setMobileOpen(false);setSearchOpen(false)}}}>
  {mobileOpen&&<button className="admin-menu-overlay" aria-label="Đóng menu" onClick={()=>setMobileOpen(false)}/>}
  <aside id="dc-sidebar" className={`sidebar ${collapsed?'collapsed':''} ${mobileOpen?'mobile-open':''}`} aria-label="Điều hướng quản trị" inert={isMobile&&!mobileOpen}>
   <Link to="/dashboard" className="sidebar-logo" onClick={navigate}><span className="sidebar-logo-icon"><Smile size={25}/></span><div className="sidebar-logo-text"><h3>Dent<span>Care</span></h3><span>QUẢN LÝ PHÒNG KHÁM</span></div></Link>
   <nav className="sidebar-nav">{visible.map((g,index)=><div className="sidebar-section" key={g.label}>
    <button className="dc-group-toggle" onClick={()=>setClosed(v=>({...v,[g.label]:!v[g.label]}))} aria-label={g.label} aria-expanded={collapsed||!closed[g.label]} aria-controls={`dc-group-${index}`} tabIndex={collapsed?-1:0} title={collapsed?g.label:undefined}><span>{g.label}</span><ChevronDown size={13} className={closed[g.label]?'dc-rotate':''}/></button>
    <div id={`dc-group-${index}`} hidden={!collapsed&&closed[g.label]}>{g.items.map(({path,label,icon:ItemIcon})=><NavLink key={path} to={path} onClick={navigate} aria-label={label} title={collapsed?label:undefined} className={({isActive})=>`nav-item ${isActive?'active':''}`}><span className="nav-icon"><ItemIcon size={18}/></span><span className="nav-label">{label}</span></NavLink>)}</div>
   </div>)}</nav>
   <div className="sidebar-footer"><div className="dc-sidebar-account"><span className="header-avatar">{getInitials(user?.full_name)}</span><div className="nav-label"><strong>{user?.full_name}</strong><small>{roleTitle(user)}</small></div></div>
    <div className="dc-sidebar-actions"><button onClick={signOut} className="nav-item" aria-label="Đăng xuất" title="Đăng xuất"><LogOut size={17}/><span className="nav-label">Đăng xuất</span></button><button onClick={toggle} className="nav-item" aria-label={collapsed?'Mở rộng sidebar':'Thu nhỏ sidebar'} title={collapsed?'Mở rộng sidebar':'Thu nhỏ sidebar'}>{collapsed?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}</button></div>
   </div>
  </aside>
  <div className={`main-content ${collapsed?'sidebar-collapsed':''}`}>
   <header className="admin-header">
    <div className="header-left"><button className="toggle-btn" onClick={toggle} aria-label="Mở hoặc đóng menu" aria-controls="dc-sidebar" aria-expanded={isMobile?mobileOpen:!collapsed}><Menu size={21}/></button><div className="dc-breadcrumb"><span>{roleTitle(user)}</span><strong>{titles[location.pathname]||'DentCare'}</strong></div></div>
    <div className="dc-search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setSearchOpen(false)}}>
     <Search size={17}/><input aria-label="Tìm chức năng quản trị" placeholder="Tìm nhanh chức năng…" aria-expanded={searchOpen} aria-controls={searchOpen?'dc-search-results':undefined} value={search} onChange={e=>{setSearch(e.target.value);setSearchOpen(true)}} onFocus={()=>setSearchOpen(true)} onKeyDown={e=>{if(e.key==='Escape')setSearchOpen(false)}}/>
     {search&&<button aria-label="Xóa tìm kiếm" onClick={()=>setSearch('')}><X size={14}/></button>}
     {searchOpen&&<div id="dc-search-results" className="dc-search-results"><small>CHỨC NĂNG BẠN CÓ THỂ TRUY CẬP</small>{matches.length?matches.map(({path,label,icon:ItemIcon})=><Link to={path} key={path} onClick={navigate}><ItemIcon size={17}/>{label}</Link>):<p>Không tìm thấy chức năng phù hợp.</p>}</div>}
    </div>
    <div className="header-right"><span className="dc-role-pill">{roleTitle(user)}</span><Notifications/><div className="dc-header-account"><div><strong>{user?.full_name}</strong><small>{user?.email || roleTitle(user)}</small></div><span className="header-avatar">{getInitials(user?.full_name)}</span></div></div>
   </header>
   <main className={`page-wrapper ${['/dashboard','/roles'].includes(location.pathname)?'dc-dashboard-page':''}`}>{children}</main>
  </div>
 </div>
}

