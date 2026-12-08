import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, ChevronRight, HeartPulse } from 'lucide-react'
import { useData } from './auth'
import { groupServices, categoryUrl } from './service-groups'

export default function ServicesMenu({ navigationOpen, onNavigate }) {
 const [open, setOpen] = useState(false), [expanded, setExpanded] = useState({}), [active, setActive] = useState(null), [submenuTop, setSubmenuTop] = useState(0)
 const root = useRef(null), trigger = useRef(null), pinned = useRef(false), location = useLocation()
 const services = useData('/services'), categories = useData('/specializations')
 const groups = groupServices(services.data?.data, categories.data?.data)
 const loading = services.loading || categories.loading, error = services.error || categories.error
 const activate = (group, element) => {
  const surface = root.current?.querySelector('.mega-surface')
  if (!surface) return
  const top = surface.getBoundingClientRect().top
  const height = Math.min(group.services.length * 46 + 65, window.innerHeight - top - 16)
  setSubmenuTop(Math.max(0, Math.min(element.getBoundingClientRect().top - top, window.innerHeight - top - height - 16)))
  setActive(group.id)
 }
 const close = () => { pinned.current=false; setOpen(false); setActive(null) }
 const navigate = () => { close(); onNavigate() }
 useEffect(() => { pinned.current=false; setOpen(false); setActive(null); setExpanded({}) }, [location.pathname, location.search, navigationOpen])
 useEffect(() => {
  if (!open) { setActive(null); return }
  const outside = event => { if (!root.current?.contains(event.target)) close() }
  const escape = event => { if (event.key === 'Escape') { event.preventDefault(); close(); trigger.current?.focus() } }
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', escape)
  return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
 }, [open])
 return <div className="services-nav" ref={root}
  onPointerEnter={event => { if (event.pointerType === 'mouse' && window.matchMedia('(min-width: 1025px) and (hover: hover)').matches) setOpen(true) }}
  onPointerLeave={event => { if (!pinned.current && event.pointerType === 'mouse' && window.matchMedia('(min-width: 1025px) and (hover: hover)').matches) close() }}
  onBlur={event => { if (!pinned.current && !event.currentTarget.contains(event.relatedTarget)) close() }}>
  <button ref={trigger} type="button" className={'services-trigger' + (location.pathname.startsWith('/dich-vu') ? ' active' : '')}
   aria-expanded={open} aria-controls="services-dropdown" onClick={() => { if(pinned.current) close(); else { pinned.current=true; setOpen(true) } }}
   onKeyDown={event => { if (event.key === 'ArrowDown') { event.preventDefault(); pinned.current=true; setOpen(true) } }}><span className="dc-nav-label"><HeartPulse size={21} aria-hidden="true"/>Dịch vụ</span><ChevronDown size={15}/></button>
  <div id="services-dropdown" className="mega-panel" hidden={!open}>
   <div className="mega-surface">
    {loading ? <p className="mega-state" role="status">Đang tải dịch vụ…</p> : error ? <div className="mega-state" role="alert"><p>Chưa tải được danh mục dịch vụ.</p><button type="button" className="text-button" onClick={() => { services.reload(); categories.reload() }}>Thử lại</button></div> : <>
     <div className="mega-columns">{groups.map(group => <section className="mega-category" key={group.id}
      onPointerEnter={event => { if (event.pointerType === 'mouse' && window.matchMedia('(min-width: 1025px)').matches) activate(group, event.currentTarget) }}>
      <div className={'mega-category-heading' + (active === group.id ? ' selected' : '')}>
       <Link className="desktop-category" to={categoryUrl(group.id)} onFocus={event => activate(group, event.currentTarget)} onClick={navigate}>{group.name}<ChevronRight size={16}/></Link>
       <button className="mega-category-toggle" type="button" aria-expanded={!!expanded[group.id]} aria-controls={'mega-group-' + group.id} onClick={() => setExpanded(value => ({...value, [group.id]: !value[group.id]}))}>{group.name}<ChevronDown size={18}/></button>
      </div>
      <ul id={'mega-group-' + group.id} className={'mobile-services mega-service-list' + (expanded[group.id] ? ' expanded' : '')}>
       <li><Link className="category-all" to={categoryUrl(group.id)} onClick={navigate}>Xem tất cả dịch vụ trong danh mục <ArrowUpRight size={13}/></Link></li>
       {group.services.map(service => <li key={service.id}><Link to={'/dich-vu/' + service.id} onClick={navigate}>{service.name}<ArrowUpRight size={13}/></Link></li>)}
       {!group.services.length && <li className="mega-empty">Chưa có dịch vụ trong danh mục này.</li>}
      </ul>
     </section>)}<Link className="mega-all" to="/dich-vu" onFocus={() => setActive(null)} onPointerEnter={() => setActive(null)} onClick={navigate}>Xem tất cả dịch vụ <ArrowUpRight size={14}/></Link></div>
     {groups.filter(group => group.id === active).map(group => <div className="service-submenu" key={group.id} style={{top: submenuTop}}>
      <div className="submenu-surface"><strong>{group.name}</strong><ul className="mega-service-list">
       {group.services.map(service => <li key={service.id}><Link to={'/dich-vu/' + service.id} onClick={navigate}>{service.name}<ArrowUpRight size={13}/></Link></li>)}
       {!group.services.length && <li className="mega-empty">Chưa có dịch vụ trong danh mục này.</li>}
      </ul></div>
     </div>)}
    </>}
   </div>
  </div>
 </div>
}
