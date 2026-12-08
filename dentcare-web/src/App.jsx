import { UserRound, CalendarDays, ClipboardList, Receipt, Bell, HeartPulse, ArrowUpRight, ShieldCheck } from 'lucide-react'
import FollowUps from './FollowUps'
import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useAuth, staffUser, StaffRedirect, SessionContinue } from './auth'
import { Catalog } from './catalog'
import Home from './Home'
import { Header, Footer } from './SiteChrome'
import { Login, Profile, Booking, Appointments, Records, Invoices, Notifications } from './customer'
import { Notice } from './components'
import Doctors, { DoctorDetail } from './Doctors'
import { About, Facilities } from './ClinicPages'
const accountLinks = [
 ['/tai-khoan','Hồ sơ cá nhân',UserRound],
 ['/dat-lich','Đặt lịch khám',CalendarDays],
 ['/lich-hen','Lịch hẹn của tôi',ClipboardList],
 ['/ho-so-kham','Hồ sơ khám',HeartPulse],
 ['/hoa-don','Hóa đơn của tôi',Receipt],
 ['/tai-kham','Chỉ định tái khám',CalendarDays],
 ['/thong-bao','Thông báo',Bell],
]
function Guard({ children }) {
 const { user, loading } = useAuth(), location = useLocation(), navigate = useNavigate()
 if (loading) return <div className="state" role="status">Đang kiểm tra đăng nhập…</div>
 if (!user) return <Navigate to={'/dang-nhap?next=' + encodeURIComponent(location.pathname + location.search)} replace />
 if (staffUser(user)) return <StaffRedirect/>
 const currentLink = accountLinks.find(([route])=>location.pathname===route||location.pathname.startsWith(route+'/')) || accountLinks[0]
 const initials = user.full_name?.trim().split(/\s+/).slice(-2).map(part=>part[0]).join('') || 'DC'
 return <div className="account-workspace"><aside className="account-sidebar"><div className="account-mobile-nav"><label htmlFor="account-section">Không gian cá nhân</label><select id="account-section" aria-label="Chọn mục tài khoản" value={currentLink[0]} onChange={e=>navigate(e.target.value)}>{accountLinks.map(([route,label])=><option key={route} value={route}>{label}</option>)}</select></div><div className="account-identity"><span className="account-avatar" aria-hidden="true">{initials}</span><div><small>TÀI KHOẢN CỦA BẠN</small><strong title={user.full_name}>{user.full_name}</strong><span title={user.email}>{user.email}</span></div></div><nav className="account-nav" aria-label="Tài khoản">{accountLinks.map(([path,name,Icon])=><NavLink key={path} to={path} end={path==='/tai-khoan'}><Icon size={19} strokeWidth={1.7} aria-hidden="true"/><span>{name}</span><ArrowUpRight className="account-nav-arrow" size={15} aria-hidden="true"/></NavLink>)}</nav><div className="account-privacy"><ShieldCheck size={20} aria-hidden="true"/><p>Thông tin sức khỏe của bạn được quản lý trong tài khoản cá nhân.</p></div></aside><div className="account-content">{children}</div></div>
}
export default function App() {
 const { user, logout } = useAuth(); const [error, setError] = useState(''); const location = useLocation()
 useEffect(() => { setError(''); window.scrollTo(0,0) }, [location.pathname, location.search])
 return <><a className="skip" href="#main">Đến nội dung chính</a><Header user={user} logout={logout} onError={setError}/><main id="main" className={location.pathname === "/" ? "container dc-home-main" : "container customer-main"}><Notice error={error}/><Routes><Route path="/auth/continue" element={<SessionContinue/>}/><Route path="/" element={<Home/>}/><Route path="/gioi-thieu" element={<About/>}/><Route path="/co-so-vat-chat" element={<Facilities/>}/><Route path="/dich-vu" element={<Catalog/>}/><Route path="/dich-vu/:id" element={<Catalog/>}/><Route path="/bac-si" element={<Doctors/>}/><Route path="/bac-si/:id" element={<DoctorDetail/>}/><Route path="/dang-nhap" element={<Login/>}/><Route path="/dang-ky" element={<Login register/>}/>{[['/tai-kham',<FollowUps/>],['/tai-khoan',<Profile/>],['/dat-lich',<Booking/>],['/lich-hen',<Appointments/>],['/ho-so-kham',<Records/>],['/ho-so-kham/:id',<Records/>],['/hoa-don',<Invoices/>],['/hoa-don/:id',<Invoices/>],['/thong-bao',<Notifications/>]].map(([path,element]) => <Route key={path} path={path} element={<Guard>{element}</Guard>}/>)}<Route path="*" element={<div className="state"><h1>Không tìm thấy trang</h1><Link to="/">Về trang chủ</Link></div>}/></Routes></main><Footer/></>
}
