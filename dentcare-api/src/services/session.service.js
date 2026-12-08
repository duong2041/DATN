'use strict';
const {randomUUID,createHash}=require('node:crypto');
const {User,sequelize}=require('../models');
const {generateAccessToken,generateRefreshToken,verifyRefreshToken}=require('../utils/helpers');
const hash=token=>createHash('sha256').update(token).digest('hex');
function sessions(value){
 if(!value)return [];
 try{const parsed=JSON.parse(value);return parsed.version===1&&Array.isArray(parsed.sessions)?parsed.sessions.filter(s=>s.expires>Date.now()):[];}catch{}
 try{const d=verifyRefreshToken(value);return [{sid:d.sid||'legacy:'+hash(value),hash:hash(value),expires:d.exp*1000}];}catch{return [];}
}
const has=(user,sid)=>sessions(user.refresh_token).some(s=>s.sid===sid);
async function locked(id,transaction,fn){const run=async t=>{const user=await User.findByPk(id,{transaction:t,lock:t.LOCK.UPDATE,include:[{association:'roles',through:{attributes:[]}}]});if(!user?.is_active)throw Error('Invalid session');return fn(user,t);};return transaction?run(transaction):sequelize.transaction(run);}
async function issue(id,{transaction,rotateToken,requiredSid,lastLogin=false}={}){
 return locked(id,transaction,async(user,t)=>{
  let list=sessions(user.refresh_token),sid=randomUUID();
  if(requiredSid&&!list.some(s=>s.sid===requiredSid))throw Error('Invalid session');
  if(rotateToken){const d=verifyRefreshToken(rotateToken),entry=list.find(s=>s.hash===hash(rotateToken));if(d.id!==id||!entry)throw Error('Invalid session');sid=entry.sid;list=list.filter(s=>s.sid!==sid);}
  const payload={id:user.id,email:user.email,roles:user.roles.map(r=>r.name),sid};
  const accessToken=generateAccessToken(payload),refreshToken=generateRefreshToken(payload);
  list.push({sid,hash:hash(refreshToken),expires:verifyRefreshToken(refreshToken).exp*1000});
  await user.update({refresh_token:JSON.stringify({version:1,sessions:list.slice(-16)}),...(lastLogin?{last_login:new Date()}: {})},{transaction:t});
  return {accessToken,refreshToken};
 });
}
async function revoke(id,sid){return locked(id,null,async(user,t)=>{const list=sessions(user.refresh_token).filter(s=>s.sid!==sid);await user.update({refresh_token:list.length?JSON.stringify({version:1,sessions:list}):null},{transaction:t});});}
module.exports={sessions,has,issue,revoke,hash};
