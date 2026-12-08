'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

// Danh mục dịch vụ nha khoa
const Service = sequelize.define('Service', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  specialization_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  name: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  price: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  duration_minutes: {
    type: DataTypes.INTEGER,
    defaultValue: 30,
    comment: 'Thời gian thực hiện dịch vụ',
  },
  warranty_months: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: 'Thời gian bảo hành (tháng)',
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  image_url: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
}, {
  tableName: 'services',
});

module.exports = Service;
