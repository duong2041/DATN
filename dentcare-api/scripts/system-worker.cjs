'use strict';

const mysql=require('mysql2/promise');
const {setTimeout:delay}=require('node:timers/promises');
const POLL_MS=10000;
const MAX_BACKOFF_MS=60000;
const LOCK_NAME='dentcare:in-app-reminders:';

async function acquireLease(config){
 const database=config.database;
 const connection=await mysql.createConnection({host:config.host,port:Number(config.port),user:config.username,password:config.password,database,connectTimeout:5000});
 const key=LOCK_NAME+database;
 try{
  const [[result]]=await connection.execute('SELECT GET_LOCK(?,0) AS acquired',[key]);
  if(result.acquired===0){await connection.end();return null;}
  if(result.acquired!==1)throw Error('MySQL advisory lock unavailable');
  return {
   async check(){
    const [[row]]=await connection.execute('SELECT IS_USED_LOCK(?) = CONNECTION_ID() AS owned',[key]);
    if(row.owned!==1)throw Error('Worker lease lost');
   },
   async close(){try{await connection.execute('SELECT RELEASE_LOCK(?)',[key]);}finally{await connection.end();}},
  };
 }catch(error){connection.destroy();throw error;}
}

async function loop({acquire,cycle,stopping,wait=delay,log=console}){
 let lease,failures=0;
 try{
  while(!stopping()){
   let interval=POLL_MS;
   try{
    if(!lease){
     lease=await acquire();
     if(!lease){log.warn('Reminder worker already active for this database');return;}
    }
    await lease.check();
    await cycle();
    if(failures)log.info('Reminder worker recovered');
    failures=0;
   }catch(error){
    failures++;
    log.error('Reminder worker cycle failed:',error.original?.code||error.code||error.name);
    interval=Math.min(MAX_BACKOFF_MS,POLL_MS*2**(failures-1));
    await lease?.close().catch(()=>{});
    lease=null;
   }
   if(!stopping())await wait(interval);
  }
 }finally{await lease?.close().catch(()=>{});}
}

async function main(){
 require('dotenv').config({quiet:true});
 require('../src/config/system-runtime-guard.cjs').assertSafe();
 if(process.env.DENTCARE_REMINDER_WORKER_ENABLED!=='true'||process.env.DENTCARE_PHASE4_CARE!=='true')throw Error('Reminder worker must be explicitly enabled with Phase 4');
 require('../src/utils/safe-logger.cjs').install();
 const db=require('../src/config/sequelize'),{Setting}=require('../src/models/System'),{tick}=require('../src/services/system.service');
 const config={...db.config,database:db.getDatabaseName()};
 let stopping=false,cutoff,lastBeat=0;
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stopping=true;});
 try{
  await loop({
   acquire:()=>acquireLease(config),stopping:()=>stopping,
   async cycle(){
    if(!cutoff){
     const [activation]=await Setting.findOrCreate({where:{key:'reminder_worker_activation'},defaults:{value:{cutoff:new Date().toISOString()}}});
     cutoff=new Date(activation.value?.cutoff);
     if(!Number.isFinite(cutoff.valueOf())){cutoff=null;throw Error('Invalid reminder activation cutoff');}
     console.info('DentCare reminder worker active', {database:config.database,poll_ms:POLL_MS,cutoff:cutoff.toISOString(),channel:'in_app'});
    }
    const control=await Setting.findOne({where:{key:'worker_control'}});
    const paused=control?.value?.paused===true;
    const {processed}=paused?{processed:0}:await tick({reminders:{cutoff},limit:10,heartbeat:false});
    if(processed)console.info('Reminder batch', {processed});
    if(Date.now()-lastBeat>=30000){
     await Setting.upsert({key:'worker_heartbeat',value:{at:new Date().toISOString(),processed,paused,pid:process.pid,transport:'in_app_only'}});
     lastBeat=Date.now();
    }
   }
  });
 }finally{await db.close();}
}

if(require.main===module)main().catch(error=>{console.error('Reminder worker stopped:',error.message);process.exitCode=1;});
module.exports={acquireLease,loop};
