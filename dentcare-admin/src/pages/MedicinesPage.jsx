import DateInput from '../DateInput'
import { hasPermission } from '../lib/permissions'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { catalogApi } from '../lib/api'
import useAuthStore from '../stores/authStore'
import { formatCurrency } from '../lib/utils'
function MedicineModal({ item, onClose, onSaved }) {
 const [form,setForm]=useState({name:item?.name||'',unit:item?.unit||'',generic_name:item?.generic_name||'',category:item?.category||'',price_per_unit:item?.price_per_unit??0,stock_quantity:item?.stock_quantity??0,min_stock_level:item?.min_stock_level??10,expiry_date:item?.expiry_date||'',description:item?.description||''})
 const set=(key,value)=>setForm(f=>({...f,[key]:value}))
 const save=useMutation({mutationFn:()=>item?catalogApi.updateMedicine(item.id,form):catalogApi.createMedicine(form),onSuccess:()=>{toast.success('Đã lưu thuốc');onSaved()},onError:e=>toast.error(e.response?.data?.message||'Không thể lưu thuốc')})
 return <div className="modal-overlay">
<form className="modal modal-md" onSubmit={e=>{e.preventDefault();save.mutate()}}>
<div className="modal-header">
<h3>{item?'Sửa thuốc':'Thêm thuốc'}</h3>
<button type="button" className="modal-close" onClick={onClose}>✕</button>
</div>
<div className="modal-body">
<div className="form-row cols-2">{[['name','Tên thuốc'],['unit','Đơn vị'],['generic_name','Hoạt chất'],['category','Nhóm thuốc']].map(([key,label])=>
<div className="form-group" key={key}>
<label htmlFor={'medicine-'+key}>{label}</label>
<input id={'medicine-'+key} className="form-control" required={['name','unit'].includes(key)} value={form[key]} onChange={e=>set(key,e.target.value)}/>
</div>)}</div>
<div className="form-row cols-2">{[['price_per_unit','Đơn giá'],['stock_quantity','Số lượng tồn'],['min_stock_level','Mức cảnh báo tồn']].map(([key,label])=>
<div className="form-group" key={key}>
<label htmlFor={'medicine-'+key}>{label}</label>
<input id={'medicine-'+key} className="form-control" type="number" min="0" step={key==='price_per_unit'?'0.01':'1'} required value={form[key]} onChange={e=>set(key,e.target.value)}/>
</div>)}<div className="form-group">
<label htmlFor="medicine-expiry">Hạn sử dụng</label>
<DateInput id="medicine-expiry" className="form-control" type="date" value={form.expiry_date} onChange={e=>set('expiry_date',e.target.value)}/>
</div>
</div>
<div className="form-group">
<label htmlFor="medicine-description">Mô tả</label>
<textarea id="medicine-description" className="form-control" value={form.description} onChange={e=>set('description',e.target.value)}/>
</div>
</div>
<div className="modal-footer">
<button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
<button className="btn btn-primary" disabled={save.isPending}>{save.isPending?'Đang lưu…':'Lưu thuốc'}</button>
</div>
</form>
</div>
}
export default function MedicinesPage(){
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[editing,setEditing]=useState(null)
 const user=useAuthStore(s=>s.user),canEdit=hasPermission(user,'medicines.update','admin','dentist'),canCreate=hasPermission(user,'medicines.create','admin','dentist'),isAdmin=user?.roles?.some(r=>['admin','owner'].includes(r.name)),qc=useQueryClient()
 const query=useQuery({queryKey:['medicines-catalog',isAdmin],queryFn:()=>catalogApi.getMedicines(isAdmin?{include_inactive:true}:undefined).then(r=>r.data.data)})
 const hide=useMutation({mutationFn:m=>catalogApi.updateMedicine(m.id,{is_active:!m.is_active}),onSuccess:()=>{toast.success('Đã cập nhật trạng thái thuốc; đơn thuốc cũ được giữ nguyên');qc.invalidateQueries({queryKey:['medicines-catalog']})},onError:e=>toast.error(e.response?.data?.message||'Không thể cập nhật thuốc')})
 const rows=(query.data||[]).filter(m=>(m.name+' '+(m.generic_name||'')).toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'))&&(filter!=='low'||Number(m.stock_quantity)<=Number(m.min_stock_level))&&(filter!=='active'||m.is_active)&&(filter!=='inactive'||!m.is_active))
 return <div>
<div className="page-header">
<div className="page-header-left">
<h2>Thuốc</h2>
<p>Danh mục thuốc dùng trong đơn thuốc và hóa đơn</p>
</div>{canCreate&&<button className="btn btn-primary" onClick={()=>setEditing({})}>Thêm thuốc</button>}</div>
<div className="filter-bar">
<input className="form-control" aria-label="Tìm thuốc" placeholder="Tìm tên thuốc, hoạt chất…" value={search} onChange={e=>setSearch(e.target.value)}/>
<select className="form-control" aria-label="Lọc tồn kho" value={filter} onChange={e=>setFilter(e.target.value)}>
<option value="all">Tất cả thuốc</option>
<option value="low">Tồn kho thấp</option><option value="active">Đang sử dụng</option>{isAdmin&&<option value="inactive">Đã ngừng sử dụng</option>}
</select>
</div>{query.isPending?<div className="loading-overlay">Đang tải thuốc…</div>:query.isError?<div role="alert" className="card">Không tải được danh mục thuốc. <button className="btn btn-secondary" onClick={()=>query.refetch()}>Thử lại</button>
</div>:<div className="card table-wrapper">
<table className="data-table">
<thead>
<tr>
<th>Tên thuốc</th>
<th>Đơn vị</th>
<th>Giá</th>
<th>Tồn kho</th>
<th>Hạn sử dụng</th>
<th>Thao tác</th>
</tr>
</thead>
<tbody>{rows.map(m=>
<tr key={m.id}>
<td>{m.name}{!m.is_active&&<span className="badge badge-warning"> Đã ngừng sử dụng</span>}<div>{m.generic_name}</div>
</td>
<td>{m.unit}</td>
<td>{formatCurrency(m.price_per_unit)}</td>
<td>{m.stock_quantity}{Number(m.stock_quantity)<=Number(m.min_stock_level)&&<span className="badge badge-warning"> Tồn thấp</span>}</td>
<td>{m.expiry_date||'Chưa cập nhật'}</td>
<td>{canEdit?<>
<button className="btn btn-sm btn-secondary" onClick={()=>setEditing(m)}>Sửa</button> <button className="btn btn-sm btn-danger" disabled={hide.isPending} onClick={()=>{if(window.confirm(m.is_active?'Ngừng sử dụng thuốc này? Đơn thuốc cũ vẫn được giữ nguyên.':'Cho phép sử dụng lại thuốc này?'))hide.mutate(m)}}>{m.is_active?'Ngừng sử dụng':'Sử dụng lại'}</button>
</>: 'Chỉ xem'}</td>
</tr>)}{!rows.length&&<tr>
<td colSpan="6">Chưa có thuốc phù hợp.</td>
</tr>}</tbody>
</table>
</div>}{editing&&<MedicineModal item={editing.id?editing:null} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);qc.invalidateQueries({queryKey:['medicines-catalog']})}}/>}
</div>
}
