import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { onSessionExpired, request } from './api';
import { tokenStore } from './storage';
import type { Tokens, User } from './types';
type Auth = {user:User|null;loading:boolean;error:string;setUser:(u:User|null)=>void;authenticate:(body:unknown,register?:boolean)=>Promise<void>;logout:()=>Promise<void>};
const Context=createContext<Auth|null>(null);
export function AuthProvider({children}:{children:ReactNode}) {
 const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 useEffect(()=>{let alive=true;onSessionExpired(()=>{setUser(null);setError('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');});tokenStore.get().then(t=>t ? request<User>('/auth/me').then(r=>{if(alive)setUser(r.data);}) : undefined).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;onSessionExpired(null);};},[]);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state==='active' && user)request<User>('/auth/me').then(r=>setUser(r.data)).catch(()=>{});});return()=>sub.remove();},[user?.id]);
 async function authenticate(body:unknown,register=false){setError('');const r=await request<Tokens>(register?'/auth/register':'/auth/login','POST',body);await tokenStore.set(r.data);const me=await request<User>('/auth/me');setUser(me.data);}
 async function logout(){try{await request('/auth/logout','POST',{refreshToken:(await tokenStore.get())?.refreshToken});}finally{await tokenStore.clear();setUser(null);setError('');}}
 return <Context.Provider value={{user,loading,error,setUser,authenticate,logout}}>{children}</Context.Provider>;
}
export function useAuth(){const value=useContext(Context);if(!value)throw Error('AuthProvider missing');return value;}
