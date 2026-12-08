import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import api from '../lib/api'
import useAuthStore from '../stores/authStore'

export const money = n => Number(n || 0).toLocaleString('vi-VN', {style:'currency',currency:'VND'})
export const date = n => n ? new Date(n).toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'}) : '—'
export const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
export const labels = {pending:'Chờ xác nhận',confirmed:'Đã xác nhận',checked_in:'Đã đến',in_progress:'Đang khám',completed:'Hoàn thành',cancelled:'Đã hủy',no_show:'Không đến',draft:'Bản nháp',unpaid:'Chờ thanh toán',partial:'Thanh toán một phần',paid:'Đã thanh toán',refunded:'Đã hoàn tiền'}
export function useResource(path) {
 const id=useAuthStore(s=>s.user?.id)
 return useQuery({queryKey:['portal',id,path],queryFn:async()=> (await api.get(path)).data,enabled:!!path,refetchInterval:path?.startsWith('/appointments?')||path?.startsWith('/notifications?')||path==='/portal/doctor/dashboard'?5000:path?.startsWith('/invoices')||path==='/portal/cashier/dashboard'||path==='/portal/cashier/billable-records'?10000:false})
}
export function useAction(fn,success='Đã lưu thay đổi') {
 const cache=useQueryClient()
 return useMutation({mutationFn:fn,onSuccess:()=>{cache.invalidateQueries({queryKey:['portal']});toast.success(success)},onError:e=>toast.error(e.response?.data?.message||'Không thể lưu. Vui lòng thử lại.')})
}
