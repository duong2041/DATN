import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
export default function PasswordField({label,name,type: _type,...props}) {
 const [visible,setVisible]=useState(false)
 return <div className="field"><label htmlFor={name}>{label}</label><div className="password-control"><input {...props} id={name} name={name} type={visible?'text':'password'}/><button type="button" className="password-toggle" aria-label={(visible?'Ẩn ':'Hiện ')+label.toLowerCase()} aria-controls={name} aria-pressed={visible} disabled={props.disabled} onClick={()=>setVisible(value=>!value)}>{visible?<EyeOff size={20} aria-hidden="true"/>:<Eye size={20} aria-hidden="true"/>}</button></div></div>
}