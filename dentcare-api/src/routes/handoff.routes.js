'use strict';
const crypto=require('node:crypto');
const router=require('express').Router();
const {authenticate}=require('../middlewares/auth.middleware');
const {User}=require('../models');
const {successResponse,errorResponse,generateAccessToken,generateRefreshToken}=require('../utils/helpers');
// Short-lived single-use tickets. No access/refresh token appears in browser URLs.
const tickets=new Map();
const sessionService=require('../services/session.service');
const names=user=>user.roles.map(r=>r.name.toLowerCase()).map(r=>r==='doctor'?'dentist':r);
function destination(user){
 const roles=names(user),staff=process.env.CLIENT_ADMIN_URL||'http://localhost:3003',customer=process.env.CLIENT_PUBLIC_URL||'http://localhost:3001';
 if(roles.includes('admin'))return staff+'/system';
 if(roles.includes('dentist'))return staff+'/doctor/dashboard';
 if(roles.includes('cashier'))return staff+'/cashier/dashboard';
 if(roles.some(r=>['patient','customer'].includes(r)))return customer+'/tai-khoan';
 return staff+'/';
}
router.post('/handoff',authenticate,(req,res)=>{
 for(const [key,value] of tickets)if(value.expires<Date.now()||value.id===req.user.id)tickets.delete(key);
 const target=new URL(destination(req.user)),code=crypto.randomBytes(32).toString('hex');
 tickets.set(code,{id:req.user.id,expires:Date.now()+60000,origin:target.origin,session:req.sessionId || sessionService.sessions(req.user.refresh_token)[0]?.sid});
 successResponse(res,{url:target.origin+'/auth/continue#'+code});
});
router.post('/exchange',async(req,res,next)=>{
 try{
  const ticket=tickets.get(req.body.code);tickets.delete(req.body.code);
  if(!ticket||ticket.expires<Date.now()||(req.headers.origin&&req.headers.origin!==ticket.origin))return errorResponse(res,'Phiên chuyển tiếp hết hạn. Vui lòng đăng nhập lại.',401);
  const user=await User.findByPk(ticket.id,{include:[{association:'roles',through:{attributes:[]}}]});
  if(!user?.is_active||!ticket.session||!sessionService.has(user,ticket.session))return errorResponse(res,'Phiên đăng nhập không còn hợp lệ',401);
  const {accessToken,refreshToken}=await sessionService.issue(user.id,{requiredSid:ticket.session});
  successResponse(res,{accessToken,refreshToken,user:await require('../services/rbac.service').present(user),target:destination(user)});
 }catch(e){next(e)}
});
module.exports=router;
