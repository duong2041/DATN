'use strict';
require('dotenv').config({quiet:true});
require('../src/config/system-runtime-guard.cjs').assertSafe();
require('../src/utils/safe-logger.cjs').install();
const email=require('../src/services/follow-up-email.service.cjs');
if(!email.config().enabled){console.error('Customer email is disabled. Configure locally before starting this dedicated worker.');process.exit(1);}
let stopping=false;process.on('SIGTERM',()=>{stopping=true});process.on('SIGINT',()=>{stopping=true});
(async()=>{do{try{console.log('Customer email batch',JSON.stringify(await email.tick()));}catch(error){console.error('Customer email batch stopped',error.code||'EMAIL_WORKER_ERROR');}if(process.argv.includes('--once'))break;if(!stopping)await new Promise(r=>setTimeout(r,30000));}while(!stopping);await require('../src/config/sequelize').close();})().catch(()=>{console.error('Email worker stopped');process.exitCode=1});