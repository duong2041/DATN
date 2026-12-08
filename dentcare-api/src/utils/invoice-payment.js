'use strict';
// Stored in the existing notes column; no schema migration is required.
const SIMULATION_PREFIX = '[DEMO_CUSTOMER_PAYMENT]';
const billingWorkflowEnabled = () => process.env.DENTCARE_PHASE3_BILLING === 'true';
const simulationEnabled = () => !billingWorkflowEnabled() && process.env.CUSTOMER_PAYMENT_SIMULATION === 'true' && process.env.NODE_ENV !== 'production';
const { Op } = require('sequelize');
const realPaymentWhere = () => ({ [Op.or]: [{ notes: null }, { notes: { [Op.notLike]: SIMULATION_PREFIX + '%' } }] });
module.exports = { billingWorkflowEnabled, SIMULATION_PREFIX, simulationEnabled, realPaymentWhere };
