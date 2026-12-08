'use strict';
const { sequelize } = require('../models');
module.exports = handler => async (req, res, next) => {
 let code = 200, body;
 const response = { status(value) { code=value; return this; }, json(value) { body=value; return this; } };
 try {
  await sequelize.transaction(async transaction => {
   req.transaction = transaction;
   await handler(req, response);
   if(code >= 400) { const e = new Error('Request rolled back'); e.response = true; throw e; }
  });
  res.status(code).json(body);
 } catch(e) { if(e.response) res.status(code).json(body); else next(e); }
 finally { delete req.transaction; }
};
