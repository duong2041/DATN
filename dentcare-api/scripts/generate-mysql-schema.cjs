'use strict';
// Offline schema compiler: no database connection and no schema/data writes.
const fs = require('node:fs');
const path = require('node:path');
process.env.DB_DIALECT = 'mysql';
process.env.DB_PORT = '3306';
process.env.DB_NAME = 'dentcare_db';
process.env.DB_SYNC = 'false';
const models = require('../src/models');
const sequelize = models.sequelize;
const qg = sequelize.getQueryInterface().queryGenerator;
const tables = Object.values(models).filter(model => model.rawAttributes);
const ordered = [], visiting = new Set(), visited = new Set();
function visit(model) {
  const name = model.tableName;
  if (visited.has(name)) return;
  if (visiting.has(name)) throw new Error('Cyclic foreign keys: ' + name);
  visiting.add(name);
  for (const attr of Object.values(model.rawAttributes)) {
    const referenced = attr.references?.model;
    const dependency = tables.find(t => t.tableName === (typeof referenced === 'string' ? referenced : referenced?.tableName));
    if (dependency && dependency !== model) visit(dependency);
  }
  visiting.delete(name); visited.add(name); ordered.push(model);
}
tables.forEach(visit);
function tableSQL(model) {
  const options = { ...model.options, uniqueKeys: model.uniqueKeys, engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_0900_as_cs' };
  const fields = qg.attributesToSQL(model.rawAttributes, { table: model.tableName, context: 'createTable' });
  let sql = qg.createTableQuery(model.tableName, fields, options);
  const used = new Set(Object.values(model.uniqueKeys || {}).map(k => 'unique:' + k.fields.join(',')));
  const indexes = [];
  for (const index of model.options.indexes || []) {
    const columns = index.fields.map(f => typeof f === 'string' ? f : f.name || f.attribute);
    const key = (index.unique ? 'unique:' : 'index:') + columns.join(',');
    if (used.has(key)) continue;
    used.add(key);
    if (index.name.length > 64) throw new Error('MySQL index name too long: ' + index.name);
    indexes.push(`${index.unique ? 'UNIQUE ' : ''}INDEX ${qg.quoteIdentifier(index.name)} (${columns.map(c => qg.quoteIdentifier(c)).join(', ')})`);
  }
  if (indexes.length) sql = sql.replace(/\) ENGINE=/, ', ' + indexes.join(', ') + ') ENGINE=');
  return sql.replace(' (', ' (\n  ').replace(/, (?=`|PRIMARY KEY|FOREIGN KEY|UNIQUE |INDEX )/g, ',\n  ').replace(/\) ENGINE=/, '\n) ENGINE=');
}
function generate(database = 'dentcare_db') {
  if (!/^[a-zA-Z0-9_]+$/.test(database)) throw new Error('Invalid database identifier');
  return [
    '-- DentCare: complete MySQL 8.0 schema, generated from the existing Sequelize models.',
    '-- Open this file in MySQL Workbench 8.0 CE and execute on MySQL Server 8.0.',
    '-- Schema only: no patient data, credentials or demo accounts are embedded.',
    '-- Existing tables/data are NOT modified. IF NOT EXISTS does not repair an incompatible table.',
    '-- For an existing schema, inspect it before running; do not use sync alter/force.',
    '-- Foreign keys remain enabled. Tables are ordered parent before child.',
    '-- DATEONLY => DATE; DATE => DATETIME (UTC); TIME => TIME; BOOLEAN => TINYINT(1); JSON => native JSON.',
    '-- Case/accent-sensitive collation preserves PostgreSQL name/email comparison semantics.',
    "SET NAMES utf8mb4 COLLATE utf8mb4_0900_as_cs;",
    "SET time_zone = '+00:00';",
    `CREATE DATABASE IF NOT EXISTS ${qg.quoteIdentifier(database)} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;`,
    `USE ${qg.quoteIdentifier(database)};`,
    ...ordered.map(model => '\n-- ' + model.tableName + '\n' + tableSQL(model)),
    '\n-- No INSERT/UPDATE/DELETE or schema-altering statements are executed by this file.',
    '-- Seed or copy data only after choosing the source and checking the target is empty.\n',
  ].join('\n');
}
if (require.main === module) {
  const target = path.join(__dirname, '../../dentcare_db.sql');
  fs.writeFileSync(target, generate(), 'utf8');
  console.log(JSON.stringify({ output: target, tables: ordered.length, foreignKeys: ordered.reduce((n,m) => n + Object.values(m.rawAttributes).filter(a => a.references).length,0), databaseConnected: false }));
}
module.exports = { generate, ordered };
