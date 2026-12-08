'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Appointment = sequelize.define('Appointment', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  appointment_code: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
  },
  patient_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  dentist_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: 'user_id của bác sĩ',
  },
  schedule_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  specialization_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  appointment_date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  start_time: {
    type: DataTypes.TIME,
    allowNull: false,
  },
  end_time: {
    type: DataTypes.TIME,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM(
      'pending',        // Chờ xác nhận
      'confirmed',      // Đã xác nhận
      'checked_in',     // Đã check-in (đang chờ)
      'in_progress',    // Đang khám
      'completed',      // Hoàn thành
      'cancelled',      // Đã hủy
      'no_show'         // Không đến
    ),
    defaultValue: 'pending',
  },
  type: {
    type: DataTypes.ENUM('walk_in', 'online', 'phone'),
    defaultValue: 'online',
    comment: 'Nguồn đặt lịch',
  },
  reason: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Lý do khám / triệu chứng',
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Ghi chú của lễ tân',
  },
  cancel_reason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  cancelled_by: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'user_id người hủy',
  },
  reminder_sent: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  created_by: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'user_id người tạo lịch (lễ tân hoặc KH)',
  },
}, {
  tableName: 'appointments',
  indexes: [
    { fields: ['patient_id'] },
    { fields: ['dentist_id', 'appointment_date'] },
    { fields: ['status'] },
  ],
});

module.exports = Appointment;
