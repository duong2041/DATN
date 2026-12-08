'use strict';
const sequelize = require('../config/sequelize');

// Import all models
const Role = require('./Role');
const DoctorProfileImage = require('./DoctorProfileImage');
const User = require('./User');
const UserRole = require('./UserRole');
const StaffProfile = require('./StaffProfile');
const Specialization = require('./Specialization');
const Schedule = require('./Schedule');
const Patient = require('./Patient');
const Appointment = require('./Appointment');
const MedicalRecord = require('./MedicalRecord');
const TreatmentDetail = require('./TreatmentDetail');
const Service = require('./Service');
const Medicine = require('./Medicine');
const Prescription = require('./Prescription');
const Invoice = require('./Invoice');
const InvoiceItem = require('./InvoiceItem');
const Notification = require('./Notification');

// ===== ASSOCIATIONS =====
DoctorProfileImage.belongsTo(User,{foreignKey:'doctor_id',as:'doctor',onDelete:'RESTRICT'});
User.hasMany(DoctorProfileImage,{foreignKey:'doctor_id',as:'profileImages',onDelete:'RESTRICT'});

// User <-> Role (N:N through UserRole)
User.belongsToMany(Role, { through: UserRole, foreignKey: 'user_id', as: 'roles' });
Role.belongsToMany(User, { through: UserRole, foreignKey: 'role_id', as: 'users' });
UserRole.belongsTo(User, { foreignKey: 'user_id' });
UserRole.belongsTo(Role, { foreignKey: 'role_id' });

// StaffProfile <-> User (1:1)
StaffProfile.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
User.hasOne(StaffProfile, { foreignKey: 'user_id', as: 'staffProfile' });

// StaffProfile <-> Specialization
StaffProfile.belongsTo(Specialization, { foreignKey: 'specialization_id', as: 'specialization' });
Specialization.hasMany(StaffProfile, { foreignKey: 'specialization_id', as: 'staff' });

// Service <-> Specialization
Service.belongsTo(Specialization, { foreignKey: 'specialization_id', as: 'specialization' });
Specialization.hasMany(Service, { foreignKey: 'specialization_id', as: 'services' });

// Schedule <-> User (dentist)
Schedule.belongsTo(User, { foreignKey: 'dentist_id', as: 'dentist' });
User.hasMany(Schedule, { foreignKey: 'dentist_id', as: 'schedules' });

// Patient <-> User
Patient.belongsTo(User, { foreignKey: 'user_id', as: 'account' });
User.hasOne(Patient, { foreignKey: 'user_id', as: 'patientProfile' });

// Appointment associations
Appointment.belongsTo(Patient, { foreignKey: 'patient_id', as: 'patient' });
Patient.hasMany(Appointment, { foreignKey: 'patient_id', as: 'appointments' });

Appointment.belongsTo(User, { foreignKey: 'dentist_id', as: 'dentist' });
User.hasMany(Appointment, { foreignKey: 'dentist_id', as: 'appointments' });

Appointment.belongsTo(Specialization, { foreignKey: 'specialization_id', as: 'specialization' });
Appointment.belongsTo(Schedule, { foreignKey: 'schedule_id', as: 'schedule' });
Appointment.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

// MedicalRecord associations
MedicalRecord.belongsTo(Patient, { foreignKey: 'patient_id', as: 'patient' });
Patient.hasMany(MedicalRecord, { foreignKey: 'patient_id', as: 'medicalRecords' });

MedicalRecord.belongsTo(User, { foreignKey: 'dentist_id', as: 'dentist' });
MedicalRecord.belongsTo(User, { foreignKey: 'nurse_id', as: 'nurse' });
MedicalRecord.belongsTo(Appointment, { foreignKey: 'appointment_id', as: 'appointment' });

// TreatmentDetail associations
TreatmentDetail.belongsTo(MedicalRecord, { foreignKey: 'medical_record_id', as: 'medicalRecord' });
MedicalRecord.hasMany(TreatmentDetail, { foreignKey: 'medical_record_id', as: 'treatments' });

TreatmentDetail.belongsTo(Service, { foreignKey: 'service_id', as: 'service' });
Service.hasMany(TreatmentDetail, { foreignKey: 'service_id', as: 'treatmentDetails' });

// Prescription associations
Prescription.belongsTo(MedicalRecord, { foreignKey: 'medical_record_id', as: 'medicalRecord' });
MedicalRecord.hasMany(Prescription, { foreignKey: 'medical_record_id', as: 'prescriptions' });

Prescription.belongsTo(Medicine, { foreignKey: 'medicine_id', as: 'medicine' });
Medicine.hasMany(Prescription, { foreignKey: 'medicine_id', as: 'prescriptions' });

// Invoice associations
Invoice.belongsTo(Patient, { foreignKey: 'patient_id', as: 'patient' });
Patient.hasMany(Invoice, { foreignKey: 'patient_id', as: 'invoices' });

Invoice.belongsTo(MedicalRecord, { foreignKey: 'medical_record_id', as: 'medicalRecord' });
Invoice.belongsTo(Appointment, { foreignKey: 'appointment_id', as: 'appointment' });
Invoice.belongsTo(User, { foreignKey: 'cashier_id', as: 'cashier' });

// InvoiceItem associations
InvoiceItem.belongsTo(Invoice, { foreignKey: 'invoice_id', as: 'invoice' });
Invoice.hasMany(InvoiceItem, { foreignKey: 'invoice_id', as: 'items' });

InvoiceItem.belongsTo(Service, { foreignKey: 'service_id', as: 'service' });
InvoiceItem.belongsTo(Medicine, { foreignKey: 'medicine_id', as: 'medicine' });

// Notification associations
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });

module.exports = {
  DoctorProfileImage,
  sequelize,
  Role,
  User,
  UserRole,
  StaffProfile,
  Specialization,
  Schedule,
  Patient,
  Appointment,
  MedicalRecord,
  TreatmentDetail,
  Service,
  Medicine,
  Prescription,
  Invoice,
  InvoiceItem,
  Notification,
};
