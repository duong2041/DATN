'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

// Chi tiết dịch vụ trong 1 lần khám (liên kết với hồ sơ bệnh án)
const TreatmentDetail = sequelize.define('TreatmentDetail', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  medical_record_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  service_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  tooth_number: {
    type: DataTypes.STRING(10),
    allowNull: true,
    comment: 'Số răng (FDI notation, ví dụ: 11, 21)',
  },
  quantity: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
  },
  unit_price: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  discount_percent: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 0,
  },
  total_price: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('planned', 'in_progress', 'completed'),
    defaultValue: 'planned',
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  completed_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
}, {
  tableName: 'treatment_details',
});

module.exports = TreatmentDetail;
