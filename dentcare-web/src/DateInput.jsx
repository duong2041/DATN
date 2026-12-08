import { useEffect, useRef, useState } from 'react'
import { maskDate } from './date-mask'
const format = value => value ? String(value).slice(0,10).split('-').reverse().join('/') : ''
export function parseDate(value) {
 if (!value) return ''
 const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
 if (!match) return null
 const [,day,month,year] = match, iso = year+'-'+month+'-'+day
 const date = new Date(iso+'T12:00:00Z')
 return +year > 0 && Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === iso ? iso : null
}
export default function DateInput({value,defaultValue='',onChange,min,max,name,id,required,disabled,readOnly,className,style,type,autoFormat=false,...props}) {
 const [draft,setDraft]=useState(format(value ?? defaultValue)), field=useRef(null)
 const iso=parseDate(draft)
 useEffect(()=>{if(value!==undefined)setDraft(format(value))},[value])
 useEffect(()=>{const input=field.current;if(!input)return;input.setCustomValidity(iso===null?'Nhập ngày hợp lệ theo dd/mm/yyyy.':iso && min && iso<min?'Ngày phải từ '+format(min)+'.':iso && max && iso>max?'Ngày phải đến '+format(max)+'.':'')},[iso,min,max])
 useEffect(()=>{const form=field.current?.form;if(!form)return;const reset=()=>setDraft(format(value ?? defaultValue));form.addEventListener('reset',reset);return()=>form.removeEventListener('reset',reset)},[value,defaultValue])
 function changeText(event){
  if(!autoFormat){update(event.target.value);return}
  const raw=event.target.value, position=event.target.selectionStart ?? raw.length
  const digitsBefore=raw.slice(0,position).replace(/\D/g,'').length
  const next=maskDate(raw)
  update(next)
  let caret=0,count=0
  while(caret<next.length && count<digitsBefore){if(/\d/.test(next[caret]))count++;caret++}
  if(next[caret]==='/')caret++
  requestAnimationFrame(()=>field.current?.setSelectionRange(caret,caret))
 }
 function deleteSeparator(event){
  if(!autoFormat || !['Backspace','Delete'].includes(event.key))return
  const input=event.currentTarget,start=input.selectionStart,end=input.selectionEnd
  if(start!==end)return
  const at=event.key==='Backspace'?start-1:start
  if(input.value[at]!=='/')return
  event.preventDefault()
  const remove=event.key==='Backspace'?at-1:at+1
  const next=maskDate(input.value.slice(0,remove)+input.value.slice(remove+1))
  update(next)
  requestAnimationFrame(()=>field.current?.setSelectionRange(Math.max(0,remove),Math.max(0,remove)))
 }
 function update(next){setDraft(next);const parsed=parseDate(next);if(parsed!==null)onChange?.({target:{value:parsed,name,id},currentTarget:{value:parsed,name,id}})}
 return <span style={{display:'inline-flex',position:'relative',verticalAlign:'middle',width:'100%',...style}}><input {...props} ref={field} id={id} className={className} type="text" inputMode="numeric" placeholder="dd/mm/yyyy" maxLength={10} value={draft} required={required} disabled={disabled} readOnly={readOnly} style={{width:'100%',minWidth:0,paddingRight:42}} onChange={changeText} onKeyDown={deleteSeparator}/><input type="hidden" name={name} value={iso || ''} disabled={disabled}/><span style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',width:24,height:24,display:'grid',placeItems:'center'}}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg><input aria-label="Chọn ngày trên lịch" onClick={e=>e.currentTarget.showPicker?.()} type="date" value={iso || ''} min={min} max={max} disabled={disabled||readOnly} onChange={e=>update(format(e.target.value))} style={{position:'absolute',inset:0,opacity:0,width:'100%',height:'100%',padding:0,border:0,cursor:'pointer'}}/></span></span>
}
