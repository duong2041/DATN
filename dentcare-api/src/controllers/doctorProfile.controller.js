'use strict';
const path=require('path'),fs=require('fs/promises'),{randomUUID}=require('crypto');
const {sequelize,User,StaffProfile,Specialization,DoctorProfileImage}=require('../models');
const {profile,validate,fail,mediaUrl}=require('../services/doctor-profile.service');
const {normalize}=require('../middlewares/doctor-upload.middleware');
const {successResponse}=require('../utils/helpers');
// Private storage: only the controlled image endpoint exposes currently linked images.
const mediaDir=path.resolve(process.env.DOCTOR_MEDIA_DIR||path.join(__dirname,'../../private-uploads/doctor-profiles'));
async function get(req,res,next){try{res.set('Cache-Control','no-store');successResponse(res,await profile(req.params.id));}catch(e){next(e)}}
async function save(req,res,next){const written=[];let committed=false;try{
 let input;try{input=JSON.parse(req.body.payload)}catch{fail('Nội dung hồ sơ không hợp lệ')}
 const values=validate(input),documents=req.files?.documents||[],avatar=req.files?.avatar?.[0];
 if(documents.length!==input.new_images.length)fail('Danh sách ảnh tải lên không khớp');if(avatar&&input.remove_avatar)fail('Không thể vừa tải và xóa ảnh chân dung');
 const normalized=[];for(const file of [...(avatar?[avatar]:[]),...documents])normalized.push(await normalize(file));
 let saved;
 await sequelize.transaction(async transaction=>{
  const user=await User.findByPk(req.params.id,{transaction,lock:transaction.LOCK.UPDATE});if(!user)fail('Không tìm thấy bác sĩ',404);
  const staff=await StaffProfile.findOne({where:{user_id:user.id},transaction,lock:transaction.LOCK.UPDATE});
  const current=await profile(user.id,transaction);if(current.version!==input.version)fail('Hồ sơ đã được cập nhật ở nơi khác. Vui lòng tải lại trước khi lưu.',409);
  if(values.specialization_id&&!await Specialization.findByPk(values.specialization_id,{transaction}))fail('Chuyên khoa không tồn tại');
  if(input.images.some(i=>!current.profileImages.some(existing=>existing.id===i.id)))fail('Ảnh không thuộc hồ sơ bác sĩ này');
  await fs.mkdir(mediaDir,{recursive:true});const keys=[];for(const buffer of normalized){const key=randomUUID()+'.webp';await fs.writeFile(path.join(mediaDir,key),buffer,{flag:'wx'});written.push(key);keys.push(key)}
  const name=values.full_name;delete values.full_name;
  await user.update({full_name:name,...(avatar?{avatar_url:mediaUrl(keys.shift())}:input.remove_avatar?{avatar_url:null}:{})},{transaction});
  await staff.update(values,{transaction});
  // Detach only the selected image records. Existing files are retained privately, never deleted automatically.
  for(const old of current.profileImages)if(!input.images.some(i=>i.id===old.id))await DoctorProfileImage.destroy({where:{id:old.id,doctor_id:user.id},transaction});
  for(const [order,image] of input.images.entries())await DoctorProfileImage.update({kind:image.kind,caption:image.caption.trim(),sort_order:order},{where:{id:image.id,doctor_id:user.id},transaction});
  for(const [index,image] of input.new_images.entries())await DoctorProfileImage.create({doctor_id:user.id,storage_key:keys[index],kind:image.kind,caption:image.caption.trim(),sort_order:input.images.length+index},{transaction});
  saved=await profile(user.id,transaction);
 });
 committed=true;
 res.set('Cache-Control','no-store');successResponse(res,saved,'Đã lưu hồ sơ bác sĩ');
 }catch(e){if(!committed)for(const key of written)await fs.unlink(path.join(mediaDir,key)).catch(()=>{});next(e)}}
async function publicList(req,res,next){try{
 const doctors=await User.findAll({attributes:['id','full_name','avatar_url'],where:{is_active:true},include:[{association:'roles',where:{name:'dentist'},attributes:[],through:{attributes:[]}},{association:'staffProfile',where:{is_profile_published:true},attributes:['specialization_id','qualification','experience_years','bio','professional_title','education','work_history','clinical_skills','license_number','license_details','certifications','is_available_online'],include:[{association:'specialization',attributes:['id','name']}]},{association:'profileImages',attributes:['id','kind','storage_key','caption','sort_order']}],order:[['id','ASC']]});
 const data=doctors.map(d=>{const row=d.get({plain:true});row.profileImages=row.profileImages.sort((a,b)=>a.sort_order-b.sort_order||a.id-b.id).map(({storage_key,...image})=>({...image,url:mediaUrl(storage_key)}));return row});res.set('Cache-Control','no-store');successResponse(res,data);
 }catch(e){next(e)}}
async function media(req,res,next){try{
 if(!/^[a-f0-9-]{36}\.webp$/.test(req.params.key))return res.sendStatus(404);
 let doctor=await User.findOne({where:{avatar_url:mediaUrl(req.params.key)},include:[{association:'staffProfile'},{association:'roles'}]});
 if(!doctor){const image=await DoctorProfileImage.findOne({where:{storage_key:req.params.key},include:[{association:'doctor',include:[{association:'staffProfile'},{association:'roles'}]}]});doctor=image?.doctor;}
 if(!doctor||!doctor.roles.some(r=>r.name==='dentist')||(!(req.rbac?require('../services/rbac.service').has(req,'doctor_profiles.view'):req.userRoles?.includes('admin'))&&(!doctor.is_active||!doctor.staffProfile?.is_profile_published)))return res.sendStatus(404);
 res.set({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'cross-origin'});res.sendFile(path.join(mediaDir,req.params.key),err=>{if(err&&!res.headersSent){if(err.code==='ENOENT')res.sendStatus(404);else next(err)}});
 }catch(e){next(e)}}
module.exports={get,save,publicList,media,mediaDir};
