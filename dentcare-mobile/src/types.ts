export type Tokens = { accessToken: string; refreshToken: string };
export type Patient = { id: number; patient_code: string; full_name: string; address?: string; date_of_birth?: string; gender?: string };
export type User = { roles?: {name:string;display_name?:string}[]; rbac_enabled?:boolean; permissions?:string[]; id: number; full_name: string; email: string; phone: string; address?: string; date_of_birth?: string; gender?: string; patientProfile?: Patient };
export type Service = { id: number; name: string; description?: string; price: string; duration_minutes?: number; specialization?: { id?: number; name: string } };
export type Doctor = { id: number; full_name: string; avatar_url?: string; staffProfile?: { professional_title?:string; education?:string; work_history?:string; clinical_skills?:string; certifications?:string; qualification?: string; bio?: string; experience_years?: number; specialization?: { name: string } } };
export type Appointment = { id: number; appointment_code: string; appointment_date: string; start_time: string; status: string; reason?: string; cancel_reason?: string; dentist?: { full_name: string }; specialization?: {name:string} };
export type Slot = { time: string; time_full: string; is_available: boolean };
export type Notification = { reference_type?:string;reference_id?:number; id: number; title: string; message: string; is_read: boolean; createdAt?: string };
export type Treatment = { id:number; service?:{name:string}; tooth_number?:string; quantity:number; total_price:string; status:string; notes?:string };
export type Prescription = { id:number; medicine?:{name:string;unit:string}; dosage:string; duration_days:number; quantity:number; instructions?:string; notes?:string };
export type MedicalRecord = { id:number; record_code:string; visit_date:string; status:string; dentist?:{full_name:string}; chief_complaint?:string; diagnosis?:string; examination_notes?:string; treatment_plan?:string; follow_up_date?:string; treatments?:Treatment[]; prescriptions?:Prescription[] };
export type InvoiceItem = {id:number;description:string;quantity:number;unit_price:string;total_price:string;discount_percent:string};
export type Invoice = {id:number;invoice_code:string;payment_status:string;payment_method?:string;subtotal:string;discount_amount:string;total_amount:string;paid_amount:string;createdAt?:string;notes?:string;items?:InvoiceItem[]};
export type Envelope<T> = { success: boolean; data: T; message: string; code?: string; meta?: { page: number; totalPages: number; total: number } };

export type WorkSchedule = {id:number;dentist_id:number;work_date:string;start_time:string;end_time:string;slot_duration_minutes:number;max_patients:number;is_available:boolean;notes?:string|null};
