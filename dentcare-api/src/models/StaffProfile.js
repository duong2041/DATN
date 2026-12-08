'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const StaffProfile = sequelize.define('StaffProfile', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
  },
  specialization_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  employee_code: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
  },
  qualification: {
    type: DataTypes.STRING(255),
    allowNull: true,
    comment: 'Bằng cấp / chứng chỉ chuyên môn',
  },
  experience_years: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  bio: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Giới thiệu ngắn (hiển thị trên web)',
  },
  professional_title: { type: DataTypes.STRING(150), allowNull: true },
  education: { type: DataTypes.TEXT, allowNull: true },
  work_history: { type: DataTypes.TEXT, allowNull: true },
  clinical_skills: { type: DataTypes.TEXT, allowNull: true },
  license_number: { type: DataTypes.STRING(100), allowNull: true },
  license_details: { type: DataTypes.TEXT, allowNull: true },
  certifications: { type: DataTypes.TEXT, allowNull: true },
  is_profile_published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  consultation_fee: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: true,
    comment: 'Phí khám cơ bản',
  },
  hire_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  contract_end_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  is_available_online: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: 'Cho phép bệnh nhân đặt lịch online',
  },
}, {
  tableName: 'staff_profiles',
});

module.exports = StaffProfile;
