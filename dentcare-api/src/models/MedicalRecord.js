'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const MedicalRecord = sequelize.define('MedicalRecord', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  record_code: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
  },
  patient_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  appointment_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  dentist_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  nurse_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  visit_date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  chief_complaint: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Lý do chính đến khám',
  },
  examination_notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Kết quả khám lâm sàng',
  },
  diagnosis: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Chẩn đoán',
  },
  treatment_plan: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Kế hoạch điều trị',
  },
  dental_chart: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: 'Dữ liệu sơ đồ răng (FDI notation JSON)',
  },
  blood_pressure: {
    type: DataTypes.STRING(20),
    allowNull: true,
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  follow_up_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
    comment: 'Ngày tái khám',
  },
  status: {
    type: DataTypes.ENUM('draft', 'completed'),
    defaultValue: 'draft',
  },
}, {
  tableName: 'medical_records',
  indexes: [
    { fields: ['patient_id'] },
    { fields: ['dentist_id'] },
  ],
});

module.exports = MedicalRecord;
