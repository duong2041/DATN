'use strict';
require('dotenv').config({ path: require('path').join(__dirname, '../../.env'), quiet: true });
require('./system-runtime-guard.cjs').assertSafe();
const dialect = process.env.DB_DIALECT || 'mysql';
if (!['mysql', 'postgres'].includes(dialect)) throw new Error('DB_DIALECT must be mysql or postgres');
const port = Number(process.env.DB_PORT || (dialect === 'postgres' ? 5432 : 3306));
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('DB_PORT is invalid');
const common = {
  username: process.env.DB_USER || (dialect === 'postgres' ? 'postgres' : 'root'),
  password: process.env.DB_PASSWORD || '',
  host: process.env.DB_HOST || '127.0.0.1',
  port,
  dialect,
  timezone: '+00:00',
  logging: false,
  pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
  define: {
    timestamps: true,
    underscored: true,
    ...(dialect === 'mysql' ? { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_0900_as_cs' } : {}),
  },
  ...(dialect === 'mysql' ? { dialectOptions: { charset: 'utf8mb4', connectTimeout: 10000 }, isolationLevel: 'READ COMMITTED' } : {}),
};
module.exports = {
  development: { ...common, database: process.env.DB_NAME || 'dentcare_db' },
  test: { ...common, database: process.env.DB_TEST_NAME || `${process.env.DB_NAME || 'dentcare_db'}_test` },
  production: { ...common, database: process.env.DB_NAME, username: process.env.DB_USER, password: process.env.DB_PASSWORD },
};
