import { useEffect, useState } from 'react'
import api from '../lib/api'
import useAuthStore from '../stores/authStore'
let transfer
export default function SessionTransfer({outgoing=false}){
 const [error,setError]=useState('')
 useEffect(()=>{
  transfer ||= outgoing ? api.post('/auth/handoff').then(r=>({url:r.data.data.url})) : api.post('/auth/exchange',{code:location.hash.slice(1)}).then(r=>{
   const d=r.data.data;localStorage.setItem('accessToken',d.accessToken);localStorage.setItem('refreshToken',d.refreshToken)
   useAuthStore.setState({user:d.user,isAuthenticated:true});history.replaceState(null,'','/auth/continue');return {url:d.target}
  })
  transfer.then(d=>location.replace(d.url)).catch(e=>{setError(e.response?.data?.message||'Không thể chuyển phiên đăng nhập');transfer=null})
 },[outgoing])
 return <div className="loading-overlay">{error?<div role="alert">{error}<p><a href="/login">Đăng nhập lại</a></p></div>:'Đang chuyển đến giao diện của bạn…'}</div>
}
