'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Prescription = sequelize.define('Prescription', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  medical_record_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  medicine_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  dosage: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: 'Liều dùng: 1 viên x 3 lần/ngày',
  },
  duration_days: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: 'Số ngày dùng',
  },
  quantity: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: 'Tổng số lượng cấp phát',
  },
  instructions: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Hướng dẫn: uống sau ăn, sáng/tối...',
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'prescriptions',
});

module.exports = Prescription;
