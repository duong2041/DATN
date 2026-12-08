'use strict';
const { DataTypes } = require('sequelize');
const sequelize = require('../config/sequelize');
const { SIMULATION_PREFIX, simulationEnabled, billingWorkflowEnabled } = require('../utils/invoice-payment');

const Invoice = sequelize.define('Invoice', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  billing_workflow: { type: DataTypes.VIRTUAL, get: billingWorkflowEnabled },
  bank_qr_enabled: {type: DataTypes.VIRTUAL, get(){return process.env.DENTCARE_PAYOS_ENABLED==='true';}},
  payment_simulated: {
    type: DataTypes.VIRTUAL,
    get() { return (this.getDataValue('notes') || '').startsWith(SIMULATION_PREFIX); },
  },
  simulation_confirmation_pending: {
    type: DataTypes.VIRTUAL,
    get() { return this.payment_simulated && this.getDataValue('payment_status') === 'paid' && !this.getDataValue('cashier_id'); },
  },
  customer_payment_enabled: {
    type: DataTypes.VIRTUAL,
    get() { return simulationEnabled() && ['unpaid', 'partial'].includes(this.getDataValue('payment_status')); },
  },
  invoice_code: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
  },
  patient_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  medical_record_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  appointment_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  cashier_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'user_id của thu ngân',
  },
  subtotal: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0,
  },
  discount_amount: {
    type: DataTypes.DECIMAL(12, 2),
    defaultValue: 0,
  },
  tax_amount: {
    type: DataTypes.DECIMAL(12, 2),
    defaultValue: 0,
  },
  total_amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  paid_amount: {
    type: DataTypes.DECIMAL(12, 2),
    defaultValue: 0,
  },
  payment_method: {
    type: DataTypes.ENUM('cash', 'bank_transfer', 'qr_code', 'card'),
    allowNull: true,
  },
  payment_status: {
    type: DataTypes.ENUM('unpaid', 'partial', 'paid', 'refunded'),
    defaultValue: 'unpaid',
  },
  payment_date: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'invoices',
  indexes: [
    { fields: ['patient_id'] },
    { fields: ['payment_status'] },
  ],
});

module.exports = Invoice;
