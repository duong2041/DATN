'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Notification = sequelize.define('Notification', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  dedupe_key: { type: DataTypes.STRING(191), unique: true, allowNull: true },
  type: {
    type: DataTypes.ENUM(
      'appointment_confirmed',
      'appointment_cancelled',
      'appointment_reminder',
      'invoice_created',
      'system'
    ),
    allowNull: false,
  },
  title: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  is_read: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  reference_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'ID của appointment/invoice tham chiếu',
  },
  reference_type: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'appointment | invoice | medical_record',
  },
}, {
  tableName: 'notifications',
  indexes: [
    { fields: ['user_id', 'is_read'] },
  ],
});

module.exports = Notification;
