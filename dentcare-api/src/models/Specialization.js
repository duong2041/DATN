'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Specialization = sequelize.define('Specialization', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING(150),
    allowNull: false,
    unique: true,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  icon_url: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
}, {
  tableName: 'specializations',
});

module.exports = Specialization;
