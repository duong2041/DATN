import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import type { DateFieldProps } from './DateField';
import { validDate } from './hooks';
import { s } from './ui';
const display=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('/'):v;
export default function DateField({label,value,onChange,min,max,testID}:DateFieldProps){
 const [draft,setDraft]=useState(display(value));
 useEffect(()=>setDraft(display(value)),[value]);
 const iso=/^\d{2}\/\d{2}\/\d{4}$/.test(draft)?draft.split('/').reverse().join('-'):'';
 const valid=!draft || (validDate(iso)&&(!min||iso>=min)&&(!max||iso<=max));
 function update(text:string){setDraft(text);const next=/^\d{2}\/\d{2}\/\d{4}$/.test(text)?text.split('/').reverse().join('-'):text;onChange(next)}
 return <View style={{gap:8}}><Text style={s.small}>{label} (ngày/tháng/năm)</Text><div style={{position:'relative'}}><input aria-label={label} data-testid={testID} inputMode="numeric" placeholder="dd/mm/yyyy" maxLength={10} value={draft} onChange={e=>update(e.target.value)} aria-invalid={!valid} style={{boxSizing:'border-box',width:'100%',padding:'14px 44px 14px 14px',border:'1px solid #b7ccc9',borderRadius:12,font:'inherit'}}/><span style={{position:'absolute',right:12,top:14}}>▦<input type="date" aria-label={'Chọn '+label} value={validDate(iso)?iso:''} min={min} max={max} onChange={e=>update(display(e.target.value))} style={{position:'absolute',inset:0,opacity:0,width:'100%',height:'100%'}}/></span></div>{!valid&&<Text accessibilityRole="alert" style={s.small}>Nhập ngày hợp lệ theo dd/mm/yyyy trong khoảng cho phép.</Text>}</View>;
}