'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');

const Role = sequelize.define('Role', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING(64),
    allowNull: false,
    unique: true,
  },
  ...(process.env.RBAC_ENABLED==='true' ? {
    is_system:{type:DataTypes.BOOLEAN,defaultValue:false},
    is_protected:{type:DataTypes.BOOLEAN,defaultValue:false},
    revision:{type:DataTypes.INTEGER.UNSIGNED,defaultValue:1},
  } : {}),
  display_name: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'roles',
});

module.exports = Role;
