'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

// Lịch làm việc của bác sĩ (theo buổi trong tuần)
const Schedule = sequelize.define('Schedule', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  dentist_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: 'ID của bác sĩ (user_id)',
  },
  work_date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  start_time: {
    type: DataTypes.TIME,
    allowNull: false,
  },
  end_time: {
    type: DataTypes.TIME,
    allowNull: false,
  },
  slot_duration_minutes: {
    type: DataTypes.INTEGER,
    defaultValue: 30,
    comment: 'Thời gian mỗi slot khám (phút)',
  },
  max_patients: {
    type: DataTypes.INTEGER,
    defaultValue: 10,
  },
  is_available: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'schedules',
  indexes: [
    { fields: ['dentist_id', 'work_date'] },
  ],
});

module.exports = Schedule;
