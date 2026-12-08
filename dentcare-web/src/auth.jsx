import { createContext, useContext, useEffect, useState } from 'react'
import { api, session } from './api'
const Auth = createContext(null)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    if (session.get()) api('/auth/me').then(r => { if (alive) setUser(r.data) }).catch(() => {}).finally(() => { if (alive) setLoading(false) })
    else setLoading(false)
    const expire = () => setUser(null)
    window.addEventListener('session-expired', expire)
    return () => { alive = false; window.removeEventListener('session-expired', expire) }
  }, [])
  useEffect(() => { let alive = true; const refresh = () => { if (session.get()) api('/auth/me').then(r => { if (alive) setUser(r.data) }).catch(() => {}) }; window.addEventListener('focus', refresh); return () => { alive = false; window.removeEventListener('focus', refresh) } }, [])
  const authenticate = async (path, body) => { const r = await api(path, { method: 'POST', body }); session.set({ accessToken: r.data.accessToken, refreshToken: r.data.refreshToken }); const me = await api('/auth/me'); if(staffUser(me.data)){const handoff=await api('/auth/handoff',{method:'POST',body:{}});window.location.replace(handoff.data.url);return} setUser(me.data) }
  const logout = async () => { try { await api('/auth/logout', { method: 'POST', body: { refreshToken: session.get()?.refreshToken } }) } finally { session.clear(); setUser(null) } }
  return <Auth.Provider value={{ user, loading, setUser, authenticate, logout }}>{children}</Auth.Provider>
}
export const useAuth = () => useContext(Auth)
export function useData(path, refreshMs=0) {
  const [state, setState] = useState({ path, loading: true, data: null, error: '' })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!path) { setState({ path, loading: false, data: null, error: '' }); return }
    let alive = true
    setState(previous=>previous.path===path&&previous.data?{...previous,error:''}:{path,loading:true,data:null,error:''})
    api(path).then(data => { if (alive) setState({ path, loading: false, data, error: '' }) }).catch(error => { if (alive) setState({ path, loading: false, data: null, error: error.message }) })
    return () => { alive = false }
  }, [path, version])
  useEffect(() => { const reload = () => setVersion(v => v + 1); const visible = () => { if (document.visibilityState === 'visible') reload() }; window.addEventListener('focus', reload); document.addEventListener('visibilitychange', visible); return () => { window.removeEventListener('focus', reload); document.removeEventListener('visibilitychange', visible) } }, [])
  useEffect(()=>{if(!refreshMs||!path)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')setVersion(v=>v+1)},refreshMs);return()=>clearInterval(timer)},[path,refreshMs])
  const current = state.path === path ? state : { loading: !!path, data: null, error: '' }
  return { ...current, reload: () => setVersion(v => v + 1) }
}

export const staffUser=user=>user?.roles?.some(r=>!['customer','patient'].includes(r.name.toLowerCase()))
let transfer
export function StaffRedirect(){
 const [error,setError]=useState('')
 useEffect(()=>{transfer ||= api('/auth/handoff',{method:'POST',body:{}});transfer.then(r=>window.location.replace(r.data.url)).catch(e=>{setError(e.message);transfer=null})},[])
 return <div className="state">{error||'Đang chuyển đến giao diện nhân viên…'}{error&&<a href="/dang-nhap">Đăng nhập lại</a>}</div>
}
let exchange
export function SessionContinue(){
 const {setUser}=useAuth(),[error,setError]=useState('')
 useEffect(()=>{exchange ||= api('/auth/exchange',{method:'POST',body:{code:location.hash.slice(1)}});exchange.then(async r=>{session.set({accessToken:r.data.accessToken,refreshToken:r.data.refreshToken});history.replaceState(null,'','/auth/continue');const me=await api('/auth/me');setUser(me.data);location.replace('/tai-khoan')}).catch(e=>{setError(e.message);exchange=null})},[setUser])
 return <div className="state">{error||'Đang đăng nhập…'}{error&&<a href="/dang-nhap">Đăng nhập lại</a>}</div>
}
