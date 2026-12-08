'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Medicine = sequelize.define('Medicine', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  generic_name: {
    type: DataTypes.STRING(255),
    allowNull: true,
    comment: 'Tên hoạt chất',
  },
  unit: {
    type: DataTypes.STRING(50),
    allowNull: false,
    comment: 'Đơn vị: viên, ống, lọ...',
  },
  category: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: 'Loại: kháng sinh, giảm đau, kháng viêm...',
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  price_per_unit: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
  },
  stock_quantity: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  min_stock_level: {
    type: DataTypes.INTEGER,
    defaultValue: 10,
    comment: 'Mức tồn kho cảnh báo',
  },
  expiry_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'medicines',
});

module.exports = Medicine;
