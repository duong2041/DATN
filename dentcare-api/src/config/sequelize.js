'use strict';
const { Sequelize } = require('sequelize');
const config = require('./database');
const environment = process.env.NODE_ENV || 'development';
const selected = config[environment];
if (!selected) throw new Error('Unsupported NODE_ENV: ' + environment);
const { database, username, password, ...options } = selected;
module.exports = new Sequelize(database, username, password, options);
