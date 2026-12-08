import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { date, validDate } from './hooks';
import { s } from './ui';
export type DateFieldProps={label:string;value:string;onChange:(v:string)=>void;min?:string;max?:string;testID?:string};
const parsed=(v:string)=>new Date(v+'T12:00:00');
export default function DateField({label,value,onChange,min,max,testID}:DateFieldProps){const[open,setOpen]=useState(false);return <View style={{gap:8}}><Text style={s.small}>{label}</Text><Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} style={s.input} onPress={()=>setOpen(!open)}><Text style={s.text}>{value?date(value):'Chọn ngày'}</Text></Pressable>{open && <DateTimePicker value={validDate(value)?parsed(value):max?parsed(max):new Date()} mode="date" minimumDate={min?parsed(min):undefined} maximumDate={max?parsed(max):undefined} onChange={(event,d)=>{if(Platform.OS!=='ios')setOpen(false);if(event.type==='set' && d)onChange(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));}}/>}</View>;}
