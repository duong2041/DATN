import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, QrCode } from 'lucide-react'
import api from '../lib/api'
import './bank-payment.css'
import { money } from './portal-shared'
import useAuthStore from '../stores/authStore'

const statuses={pending:'Đang chờ thanh toán',paid:'Đã thanh toán',expired:'QR đã hết hạn',cancelled:'QR đã hủy',review:'Cần đối soát'}

export default function BankQrPayment({id,refreshInvoice}){
 const path='/portal/cashier/invoices/'+id+'/bank-qr'
 const [copyMessage,setCopyMessage]=useState('')
 const cache=useQueryClient()
 const userId=useAuthStore(store=>store.user?.id)
 const key=['bank-qr',userId,id]
 const state=useQuery({queryKey:key,queryFn:()=>api.get(path).then(result=>result.data.data),refetchOnWindowFocus:true})
 const begin=useMutation({mutationFn:()=>api.post(path).then(result=>result.data.data),onSuccess:data=>cache.setQueryData(key,data)})
 const status=state.data?.status
 const check=useQuery({
  queryKey:['payos-check',userId,id,state.data?.order_code],
  enabled:status==='pending'||status==='review',
  queryFn:()=>api.post(path+'/check').then(result=>result.data.data),
  refetchInterval:5000,retry:false,
 })
 useEffect(()=>{
  if(!check.data||check.data.order_code!==state.data?.order_code)return
  cache.setQueryData(['bank-qr',userId,id],check.data)
  if(check.data.status==='paid')refreshInvoice()
 },[cache,check.data,id,refreshInvoice,state.data?.order_code,userId])
 const row=state.data
 const error=begin.error||check.error||state.error
 const reference=row ? 'DC'+row.order_code : ''
 const canCreate=!row||['cancelled','expired'].includes(row.status)

 async function copy(label,value){
  try{
   await navigator.clipboard.writeText(value)
   setCopyMessage('Đã sao chép '+label.toLowerCase())
  }catch{
   setCopyMessage('Không thể sao chép. Bạn có thể chọn và sao chép trực tiếp.')
  }
 }

 return <section className="bank-payment" aria-label="Thanh toán chuyển khoản">
  <header className="bank-payment-header">
   <div className="bank-payment-heading">
    <span className="bank-payment-icon"><QrCode size={21} aria-hidden="true"/></span>
    <div><h3>Thanh toán chuyển khoản</h3><p>VietQR qua payOS</p></div>
   </div>
   {row&&<span role="status" className={'bank-payment-status '+row.status}>{statuses[row.status]}</span>}
  </header>

  {row?.qr_image&&<div className="bank-payment-grid">
   <figure className="bank-payment-qr">
    <img width="240" height="240" src={row.qr_image} alt="Mã VietQR thanh toán hóa đơn"/>
    <figcaption>Mở ứng dụng ngân hàng để quét mã</figcaption>
   </figure>
   <div className="bank-payment-details">
    <dl>
     <div><dt>Ngân hàng</dt><dd>MB Bank</dd></div>
     <div><dt>Số tiền cần chuyển</dt><dd className="bank-payment-amount">{money(row.amount)}</dd><button type="button" className="btn btn-secondary" onClick={()=>copy('Số tiền',String(Number(row.amount)))}><Copy size={14}/>Sao chép</button></div>
     <div><dt>Nội dung chuyển khoản</dt><dd className="bank-payment-reference">{reference}</dd><button type="button" className="btn btn-secondary" onClick={()=>copy('Nội dung',reference)}><Copy size={14}/>Sao chép</button></div>
    </dl>
    <p className="bank-payment-note">Hệ thống tự cập nhật khi payOS xác nhận đã nhận đủ tiền.</p>
    <span className="bank-payment-feedback" role="status">{copyMessage}</span>
   </div>
  </div>}

  {canCreate&&<div className="bank-payment-start">
   <button type="button" className="btn btn-primary" disabled={state.isPending||begin.isPending} onClick={()=>{setCopyMessage('');begin.mutate()}}>
    <QrCode size={16}/>{begin.isPending?'Đang tạo mã QR…':row?'Tạo lại mã QR':'Tạo QR chuyển khoản'}
   </button>
  </div>}
  {error&&<p className="bank-payment-error" role="alert">{error.response?.data?.message||'Không thể kiểm tra thanh toán. Vui lòng thử lại.'}</p>}
 </section>
}
