'use strict';
const groups=[
 ['dashboard','Tổng quan',['view']],
 ['reports','Báo cáo',['view']],
 ['users','Tài khoản & nhân viên',['view','create','update','deactivate','assign_roles']],
 ['roles','Vai trò & Phân quyền',['manage']],
 ['doctor_profiles','Hồ sơ bác sĩ',['view','update']],
 ['patients','Bệnh nhân',['view','create','update']],
 ['appointments','Lịch hẹn',['view','create','update','confirm','check_in','cancel']],
 ['schedules','Lịch làm việc',['view','create','update','delete']],
 ['medical_records','Bệnh án',['view','create','update']],
 ['treatments','Điều trị',['view','update']],
 ['prescriptions','Đơn thuốc',['view','update']],
 ['services','Dịch vụ',['view','create','update','delete']],
 ['specializations','Chuyên khoa',['view','create','update']],
 ['medicines','Thuốc',['view','create','update']],
 ['invoices','Hóa đơn & thanh toán',['view','create','pay','confirm_simulation']],
];
const labels={view:'Xem',create:'Thêm',update:'Sửa',delete:'Xóa / ngừng sử dụng',deactivate:'Vô hiệu hóa',assign_roles:'Gán vai trò',manage:'Quản lý',confirm:'Xác nhận',check_in:'Tiếp nhận',cancel:'Hủy lịch',pay:'Thu tiền',confirm_simulation:'Xác nhận mô phỏng'};
const scoped=new Set(['patients','appointments','schedules','medical_records','treatments','prescriptions']);
const catalogue=groups.flatMap(([resource,group,actions])=>actions.map(action=>({code:resource+'.'+action,resource,action,display_name:labels[action],group_name:group,scoped:scoped.has(resource),protected:resource==='roles'||action==='assign_roles'})));
const reads=['services.view','specializations.view','schedules.view'];
const defaults={
 admin:catalogue.map(p=>p.code),
 owner:['dashboard.view','reports.view','users.view','appointments.view','invoices.view','medicines.view','services.create','services.update',...reads],
 hr_manager:['users.view','users.create','users.update','patients.view','schedules.create','schedules.update','schedules.delete',...reads],
 dentist:['patients.view','patients.update','appointments.view','appointments.update','appointments.confirm','appointments.check_in','medical_records.view','medical_records.create','medical_records.update','treatments.view','treatments.update','prescriptions.view','prescriptions.update','medicines.view','medicines.create','medicines.update',...reads],
 nurse:['patients.view','appointments.view','medical_records.view','treatments.view','prescriptions.view','medicines.view',...reads],
 receptionist:['patients.view','patients.create','patients.update','appointments.view','appointments.create','appointments.update','appointments.confirm','appointments.check_in','appointments.cancel',...reads],
 cashier:['patients.view','invoices.view','invoices.create','invoices.pay','invoices.confirm_simulation','medicines.view',...reads],
 customer:[],patient:[],
};
const extras={system:['view','configure'],audit_logs:['view'],notification_deliveries:['view','retry'],follow_ups:['view','create','update','cancel','contact','book']};
for(const [resource,actions] of Object.entries(extras))for(const action of actions)catalogue.push({code:resource+'.'+action,resource,action,display_name:action,group_name:resource,scoped:resource==='follow_ups',protected:resource!=='follow_ups'});
defaults.admin=['users.view','users.create','users.update','users.deactivate','users.assign_roles','roles.manage','system.view','system.configure','audit_logs.view','notification_deliveries.view','notification_deliveries.retry'];
defaults.clinic_manager=['dashboard.view','appointments.view','appointments.create','appointments.update','appointments.confirm','appointments.check_in','appointments.cancel','patients.view','schedules.view','schedules.create','schedules.update','follow_ups.view','follow_ups.contact','follow_ups.book'];
defaults.dentist.push('follow_ups.view','follow_ups.create','follow_ups.update','follow_ups.cancel');
defaults.receptionist.push('follow_ups.view','follow_ups.contact','follow_ups.book');
module.exports={catalogue,defaults};
