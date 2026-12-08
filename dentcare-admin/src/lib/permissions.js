export const pageRoles = {
 '/dashboard': ['admin','owner'],
 '/appointments': ['admin','owner','receptionist','dentist','nurse'],
 '/patients': ['admin','receptionist','dentist','nurse','hr_manager','cashier'],
 '/medical-records': ['admin','dentist','nurse'],
 '/invoices': ['admin','cashier','owner'],
 '/staff': ['admin','hr_manager','owner'],
 '/customer-accounts': ['admin','hr_manager','owner'],
 '/medicines': ['admin','owner','dentist','nurse','cashier'],
 '/services': ['admin','owner','dentist','nurse','receptionist','cashier','hr_manager'],
 '/schedules': ['admin','owner','dentist','nurse','receptionist','cashier','hr_manager'],
 '/reports': ['admin','owner'],
}

export const roleNames = user => user?.roles?.map(r => (r.name || r).toLowerCase()).map(r=>r==='doctor'?'dentist':r) || []
export const homePath = user => {
 if(user?.rbac_enabled){
  const roles=roleNames(user)
  if(roles.includes('admin'))return '/system'
  if(roles.includes('dentist'))return '/doctor/'+(['dashboard','appointments','patients','records','prescriptions','schedules','account'].find(p=>portalAllowed(user,'doctor',p))||'account')
  if(roles.includes('cashier'))return '/cashier/'+(['dashboard','invoices','payments','patients','account'].find(p=>portalAllowed(user,'cashier',p))||'account')
  if(roles.some(r=>['customer','patient'].includes(r)))return '/customer-redirect'
  return Object.keys(routePermissions).find(p=>canVisit(user,p))||'/access-denied'
 }
 const roles=roleNames(user)
 if(roles.includes('admin'))return '/system'
 if(roles.includes('dentist'))return '/doctor/dashboard'
 if(roles.includes('cashier'))return '/cashier/dashboard'
 if(roles.some(r=>['customer','patient'].includes(r)))return '/customer-redirect'
 return Object.keys(pageRoles).find(p=>roles.some(r=>pageRoles[p].includes(r))) || '/login'
}
export const canVisit = (user,path) => {
 if(path==='/roles')return !!user?.rbac_enabled&&roleNames(user).includes('admin')
 if(path==='/access-denied')return !!user
 if(user?.rbac_enabled)return !!routePermissions[path]?.some(p=>hasPermission(user,p))
 const roles=roleNames(user)
 if(roles.includes('admin'))return true
 if(roles.includes('dentist')||roles.includes('cashier')||roles.some(r=>['patient','customer'].includes(r)))return false
 return roles.some(r=>pageRoles[path]?.includes(r))
}

export const routePermissions={'/system':['system.view'],'/follow-ups':['follow_ups.view'],'/dashboard':['dashboard.view'],'/appointments':['appointments.view'],'/patients':['patients.view'],'/medical-records':['medical_records.view'],'/invoices':['invoices.view'],'/staff':['users.view'],'/customer-accounts':['users.view'],'/medicines':['medicines.view'],'/services':['services.view','specializations.view'],'/schedules':['schedules.view'],'/reports':['reports.view']}
export const hasPermission=(user,code,...legacyRoles)=>user?.rbac_enabled?!!user.permissions?.includes(code):legacyRoles.length?roleNames(user).some(r=>legacyRoles.includes(r)):true
export const appointmentPermission=status=>'appointments.'+({confirmed:'confirm',checked_in:'check_in',cancelled:'cancel'}[status]||'update')
export function portalAllowed(user,kind,section){if(!user?.rbac_enabled)return true;if(['account','notifications'].includes(section))return true;const map={'follow-ups':['follow_ups.view'],dashboard:kind==='doctor'?['appointments.view','schedules.view']:['invoices.view'],appointments:['appointments.view'],patients:['patients.view'],records:['medical_records.view'],prescriptions:['medical_records.view','prescriptions.view'],schedules:['schedules.view'],invoices:['invoices.view'],payments:['invoices.view','invoices.pay'],transactions:['invoices.view']};const keys=map[section]||[];return keys.length>0&&(section==='dashboard'&&kind==='doctor'?keys.some(p=>hasPermission(user,p)):keys.every(p=>hasPermission(user,p)))}

export const roleTitle = user => {
 const names = {admin:'System Admin',owner:'Chủ phòng khám',clinic_manager:'Quản lý phòng khám',dentist:'Bác sĩ',receptionist:'Lễ tân',cashier:'Thu ngân'}
 const roles=roleNames(user)
 return Object.keys(names).filter(role=>roles.includes(role)).map(role=>names[role]).join(' · ') || user?.roles?.[0]?.display_name || 'Nhân viên'
}
