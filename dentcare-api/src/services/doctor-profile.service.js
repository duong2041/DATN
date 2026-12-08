'use strict';
const crypto=require('crypto');
const {User,StaffProfile,Specialization,DoctorProfileImage}=require('../models');
const textFields={full_name:150,professional_title:150,qualification:255,bio:10000,education:10000,work_history:10000,clinical_skills:10000,license_number:100,license_details:10000,certifications:10000};
const extraFields=['professional_title','education','work_history','clinical_skills','license_number','license_details','certifications','is_profile_published'];
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const mediaUrl=key=>'/api/doctor-media/'+key;
async function profile(id,transaction){
 const user=await User.findByPk(id,{transaction,attributes:['id','full_name','avatar_url','is_active'],include:[{association:'roles',attributes:['name'],through:{attributes:[]}},{association:'staffProfile',include:[{association:'specialization'}]},{association:'profileImages'}]});
 if(!user||!user.roles.some(r=>r.name==='dentist')||!user.staffProfile)fail('Không tìm thấy hồ sơ bác sĩ',404);
 const data=user.get({plain:true});data.profileImages.sort((a,b)=>a.sort_order-b.sort_order||a.id-b.id);
 data.profileImages=data.profileImages.map(image=>({...image,url:mediaUrl(image.storage_key)}));
 data.version=crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');return data;
}
function validate(input){
 if(!input||typeof input!=='object'||Array.isArray(input))fail('Hồ sơ không hợp lệ');
 const allowed=[...Object.keys(textFields),'specialization_id','experience_years','is_profile_published','remove_avatar','images','new_images','version'];
 if(Object.keys(input).some(k=>!allowed.includes(k)))fail('Hồ sơ chứa trường không được phép');
 const fields={};for(const [key,max] of Object.entries(textFields)){if(input[key]!==undefined){if(typeof input[key]!=='string'||input[key].length>max)fail('Nội dung '+key+' vượt giới hạn hoặc không hợp lệ');fields[key]=input[key].trim()||null;}}
 if(!fields.full_name)fail('Vui lòng nhập họ tên bác sĩ');
 if(input.specialization_id!==null&&(!Number.isInteger(input.specialization_id)||input.specialization_id<1))fail('Chuyên khoa không hợp lệ');fields.specialization_id=input.specialization_id;
 if(!Number.isInteger(input.experience_years)||input.experience_years<0||input.experience_years>100)fail('Kinh nghiệm phải là số nguyên từ 0 đến 100');fields.experience_years=input.experience_years;
 if(typeof input.is_profile_published!=='boolean'||typeof input.remove_avatar!=='boolean')fail('Trạng thái hồ sơ không hợp lệ');fields.is_profile_published=input.is_profile_published;
 if(typeof input.version!=='string'||!/^[a-f0-9]{64}$/.test(input.version))fail('Vui lòng tải lại hồ sơ trước khi lưu');
 if(!Array.isArray(input.images)||!Array.isArray(input.new_images)||input.images.length+input.new_images.length>20)fail('Tối đa 20 ảnh bằng cấp/chứng chỉ');
 for(const image of [...input.images,...input.new_images]){if(!image||!['qualification','certificate'].includes(image.kind)||typeof image.caption!=='string'||image.caption.length>255)fail('Thông tin ảnh không hợp lệ');}
 if(input.images.some(i=>!Number.isInteger(i.id)||i.id<1)||new Set(input.images.map(i=>i.id)).size!==input.images.length)fail('Danh sách ảnh không hợp lệ');
 return fields;
}
module.exports={profile,validate,fail,mediaUrl,extraFields};
