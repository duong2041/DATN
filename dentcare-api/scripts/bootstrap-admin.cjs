'use strict';
const path=require('node:path');const dotenv=require('dotenv');dotenv.config({path:path.join(__dirname,'../.env'),quiet:true});dotenv.config({path:path.join(__dirname,'../.env.bootstrap'),quiet:true});
process.env.NODE_ENV='development';process.env.DB_SYNC='false';
const {sequelize,User,Role}=require('../src/models');
(async()=>{try{
 if(sequelize.getDialect()!=='mysql'||sequelize.getDatabaseName()!=='dentcare_db')throw Error('Bootstrap requires MySQL dentcare_db');
 const email=process.env.ADMIN_EMAIL,name=process.env.ADMIN_NAME,password=process.env.ADMIN_PASSWORD;
 if(!email||!name||!password||password.length<6||Buffer.byteLength(password)>72)throw Error('Fill ADMIN_PASSWORD in dentcare-api/.env.bootstrap (6+ characters, at most 72 UTF-8 bytes)');
 await sequelize.transaction(async transaction=>{
  const existing=await User.findOne({where:{email},transaction});if(existing)throw Error('Account exists; no password or role changes performed');
  const names={admin:'Quản trị viên',owner:'Chủ phòng khám',hr_manager:'Nhân sự',dentist:'Bác sĩ',nurse:'Y tá',receptionist:'Lễ tân',cashier:'Thu ngân',customer:'Khách hàng',patient:'Bệnh nhân'};
  for(const [name,display_name]of Object.entries(names))await Role.findOrCreate({where:{name},defaults:{display_name},transaction});
  const user=await User.create({email,full_name:name,password_hash:password,is_active:true},{transaction});
  await user.addRole(await Role.findOne({where:{name:'admin'},transaction}),{transaction});
 });console.log('PASS: roles and first administrator created in MySQL dentcare_db. No demo patients/catalog added.');
 }catch(e){console.error(e.name==='Error'?e.message:e.name);process.exitCode=1;}finally{await sequelize.close();}})();
