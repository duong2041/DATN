'use strict';
// Read-only connectivity/schema audit. Never authenticates an application user or updates a row.
const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');
const arg = process.argv.find(a => a.startsWith('--env='));
if (arg) {
 const target = path.resolve(arg.slice(6));
 if (!fs.existsSync(target)) throw new Error('Configuration file not found: ' + target);
 const values = dotenv.parse(fs.readFileSync(target));
 for (const key of ['DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','DB_DIALECT']) {
  if (values[key] !== undefined) process.env[key] = values[key];
 }
}
dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });
process.env.NODE_ENV = 'development';
process.env.DB_SYNC = 'false';
const { sequelize, ...models } = require('../src/models');
(async () => {
 try {
  await sequelize.authenticate();
  const mysql = sequelize.getDialect() === 'mysql';
  const [version] = await sequelize.query(mysql ? 'SELECT VERSION() AS version, DATABASE() AS database_name, @@session.time_zone AS timezone, @@session.sql_mode AS sql_mode' : 'SELECT version() AS version, current_database() AS database_name');
  const existing = await sequelize.getQueryInterface().showAllTables();
  const names = existing.map(t => typeof t === 'string' ? t : t.tableName);
  const missing = Object.values(models).filter(m => m.rawAttributes && !names.includes(m.tableName)).map(m => m.tableName);
  console.log(JSON.stringify({ connection:'PASS', dialect:sequelize.getDialect(), host:sequelize.config.host, port:sequelize.config.port, server:version[0], expectedTables:16, tablesFound:names.length, missingTables:missing },null,2));
  if (missing.length || (mysql && !/^8\.0\./.test(version[0].version))) process.exitCode = 2;
 } catch (error) {
  console.error(JSON.stringify({ connection:'FAIL', dialect:sequelize.getDialect(), host:sequelize.config.host, port:sequelize.config.port, database:sequelize.config.database, error:error.original?.code || error.name }));
  process.exitCode = 1;
 } finally { await sequelize.close(); }
})();
