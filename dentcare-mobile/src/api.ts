import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { tokenStore } from './storage';
import type { Envelope, Tokens } from './types';
const metroHost = Constants.expoConfig?.hostUri?.split(':')[0];
const host = Platform.OS === 'web' ? window.location.hostname : metroHost || (Platform.OS === 'android' ? '10.0.2.2' : 'localhost');
export const API_URL = process.env.EXPO_PUBLIC_API_URL || `http://${host}:5000/api`;
let refreshing: Promise<void> | null = null;
let expire: (() => void) | null = null;
export function onSessionExpired(handler: (() => void) | null) { expire = handler; }
export async function request<T>(path: string, method = 'GET', body?: unknown, retry = true): Promise<Envelope<T>> {
 const tokens = await tokenStore.get();
 const controller = new AbortController(); const timer = setTimeout(() => controller.abort(),15000);
 let response: Response;
 try { response = await fetch(API_URL+path, { method, signal: controller.signal, headers: { 'Content-Type':'application/json', ...(tokens ? {Authorization:'Bearer '+tokens.accessToken} : {}) }, ...(body ? {body:JSON.stringify(body)} : {}) }); } catch (error) { throw Error((error as Error).name === 'AbortError' ? 'Kết nối quá lâu. Vui lòng thử lại.' : 'Không thể kết nối phòng khám. Kiểm tra Wi-Fi và địa chỉ API.'); } finally { clearTimeout(timer); }
 let payload: Envelope<T>;
 try { payload = await response.json(); } catch { throw Error('Máy chủ tạm thời không phản hồi. Vui lòng thử lại.'); }
 if(response.status === 401 && payload.code === 'TOKEN_EXPIRED' && tokens?.refreshToken && retry) {
  if(!refreshing) refreshing = request<Tokens>('/auth/refresh-token','POST',{refreshToken:tokens.refreshToken},false).then(r=>tokenStore.set(r.data)).finally(()=>{refreshing=null;});
  try { await refreshing; } catch { await tokenStore.clear(); expire?.(); throw Error('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.'); }
  return request<T>(path,method,body,false);
 }
 if(!response.ok) { if(response.status===401 && path!=='/auth/login') {await tokenStore.clear();expire?.();} throw Error(payload.message || 'Không thể kết nối phòng khám.'); }
 return payload;
}
