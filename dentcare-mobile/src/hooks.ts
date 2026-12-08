import { useCallback, useEffect, useState } from 'react';
import { request } from './api';
import { AppState, Platform } from 'react-native';
import type { Envelope } from './types';
export function useLoad<T>(path:string|null,refreshMs=0) {
 useEffect(()=>{const reload=()=>setVersion(v=>v+1);const sub=AppState.addEventListener('change',state=>{if(state==='active')reload();});if(Platform.OS==='web')window.addEventListener('focus',reload);return()=>{sub.remove();if(Platform.OS==='web')window.removeEventListener('focus',reload);};},[]);
 const [data,setData]=useState<Envelope<T>|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(!!path),[version,setVersion]=useState(0),[loadedPath,setLoadedPath]=useState<string|null>(null);
 useEffect(()=>{let alive=true;if(!refreshMs)setData(null);setError('');if(!path){setLoading(false);return;}setLoading(!refreshMs||loadedPath!==path);request<T>(path).then(r=>{if(alive){setData(r);setLoadedPath(path);}}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return ()=>{alive=false;};},[path,version,refreshMs]);
 useEffect(()=>{if(!refreshMs||!path)return;const timer=setInterval(()=>{if(AppState.currentState==='active')setVersion(v=>v+1)},refreshMs);return()=>clearInterval(timer)},[path,refreshMs]);
 return {data:loadedPath===path?data:null,error,loading,reload:useCallback(()=>setVersion(v=>v+1),[])};
}
export const money=(n:string|number|undefined)=>Number(n || 0).toLocaleString('vi-VN')+' ₫';
export const date=(value?:string)=>value ? /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').reverse().join('/') : new Date(value).toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'}) : 'Chưa cập nhật';
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
export const canCancel=(a:{status:string;appointment_date:string;start_time:string})=>['pending','confirmed'].includes(a.status) && new Date(a.appointment_date+'T'+a.start_time+'+07:00')>new Date();
