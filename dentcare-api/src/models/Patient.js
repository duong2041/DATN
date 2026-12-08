'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Patient = sequelize.define('Patient', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'Liên kết tài khoản nếu có',
  },
  patient_code: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
  },
  full_name: {
    type: DataTypes.STRING(150),
    allowNull: false,
  },
  phone: {
    type: DataTypes.STRING(20),
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING(191),
    allowNull: true,
  },
  date_of_birth: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  gender: {
    type: DataTypes.ENUM('male', 'female', 'other'),
    allowNull: true,
  },
  address: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  blood_type: {
    type: DataTypes.ENUM('A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'),
    allowNull: true,
  },
  allergies: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Dị ứng thuốc hoặc vật liệu',
  },
  medical_notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Tiền sử bệnh lý quan trọng',
  },
  emergency_contact_name: {
    type: DataTypes.STRING(150),
    allowNull: true,
  },
  emergency_contact_phone: {
    type: DataTypes.STRING(20),
    allowNull: true,
  },
}, {
  tableName: 'patients',
});

module.exports = Patient;
