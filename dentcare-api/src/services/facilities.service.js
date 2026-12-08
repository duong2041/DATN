'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID,createHash}=require('node:crypto');
const dataDir=path.resolve(process.env.FACILITY_DATA_DIR||path.join(__dirname,'../../content/facilities'));
const mediaDir=path.resolve(process.env.FACILITY_MEDIA_DIR||path.join(__dirname,'../../private-uploads/facilities'));
const catalogPath=path.join(dataDir,'catalog.json');
const categories=[{id:'overview',name:'Tổng quan phòng khám'},{id:'reception',name:'Lễ tân và khu vực tiếp đón'},{id:'treatment',name:'Phòng khám và điều trị'},{id:'equipment',name:'Trang thiết bị nha khoa'},{id:'sterilization',name:'Khu vực vô trùng'}];
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const version=catalog=>createHash('sha256').update(JSON.stringify(catalog)).digest('hex');
const mediaUrl=key=>'/api/facility-media/'+key;
function initial(){return {schema_version:1,areas:categories.map((c,index)=>({id:c.id,category:c.id,name:c.name,description:'',sort_order:index*10,is_published:true,cover_image_id:null,images:[],deleted_at:null,updated_at:null}))}}
async function read(){try{const c=JSON.parse(await fs.readFile(catalogPath,'utf8'));if(c.schema_version!==1||!Array.isArray(c.areas)||c.areas.some(a=>!Array.isArray(a.images)))throw Error('Invalid content');return c}catch(e){if(e.code==='ENOENT'){try{const history=await fs.readdir(path.join(dataDir,'history'));if(history.length)fail('Thiếu nội dung cơ sở vật chất. Vui lòng khôi phục bản sao lưu.',503)}catch(historyError){if(historyError.code!=='ENOENT')throw historyError}return initial()}fail('Không đọc được nội dung cơ sở vật chất. Vui lòng kiểm tra bản sao lưu.',503)}}
function present(catalog,admin=false){return {version:version(catalog),categories,areas:catalog.areas.filter(a=>admin||(!a.deleted_at&&a.is_published)).sort((a,b)=>a.sort_order-b.sort_order||a.id.localeCompare(b.id)).map(a=>({...a,images:a.images.map(({storage_key,...image})=>({...image,url:mediaUrl(storage_key)}))}))}}
function validate(input){
 if(!input||typeof input!=='object'||Array.isArray(input))fail('Thông tin khu vực không hợp lệ');
 const allowed=['name','description','category','sort_order','is_published','cover_image_id','images','new_images','image_order','version'];if(Object.keys(input).some(k=>!allowed.includes(k)))fail('Nội dung chứa trường không được phép');
 if(typeof input.name!=='string'||!input.name.trim()||input.name.length>150)fail('Tên khu vực là bắt buộc, tối đa 150 ký tự');
 if(typeof input.description!=='string'||input.description.length>10000)fail('Mô tả tối đa 10.000 ký tự');
 if(!categories.some(c=>c.id===input.category))fail('Nhóm khu vực không hợp lệ');
 if(!Number.isInteger(input.sort_order)||input.sort_order<0||input.sort_order>10000)fail('Thứ tự phải là số nguyên từ 0 đến 10.000');
 if(typeof input.is_published!=='boolean')fail('Trạng thái hiển thị không hợp lệ');
 if(!Array.isArray(input.images)||!Array.isArray(input.new_images)||input.images.length+input.new_images.length>20||input.new_images.length>10)fail('Tối đa 20 ảnh/khu vực, mỗi lần tải thêm tối đa 10 ảnh');
 const all=[...input.images,...input.new_images];if(all.some(i=>!i||!uuid.test(i.id)||typeof i.caption!=='string'||i.caption.length>255)||new Set(all.map(i=>i.id)).size!==all.length)fail('Danh sách ảnh hoặc chú thích không hợp lệ');
 if(input.cover_image_id!==null&&!all.some(i=>i.id===input.cover_image_id))fail('Ảnh đại diện phải thuộc khu vực và còn trong danh sách ảnh');
 if(all.length&&!input.cover_image_id)fail('Vui lòng chọn ảnh đại diện cho khu vực');
 if(input.image_order!==undefined&&(!Array.isArray(input.image_order)||input.image_order.length!==all.length||new Set(input.image_order).size!==all.length||input.image_order.some(id=>!all.some(i=>i.id===id))))fail('Thứ tự ảnh không hợp lệ');
 assertVersion(input.version);return input;
}
function assertVersion(v){if(typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v))fail('Vui lòng tải lại dữ liệu trước khi lưu')}
// A filesystem lock protects writes across processes. Each replacement first archives the previous catalog.
async function mutate(expected,callback){assertVersion(expected);await fs.mkdir(dataDir,{recursive:true});const lockPath=path.join(dataDir,'write.lock');let lock;for(let i=0;i<50;i++){try{lock=await fs.open(lockPath,'wx');break}catch(e){if(e.code!=='EEXIST')throw e;await new Promise(r=>setTimeout(r,50))}}if(!lock)fail('Nội dung đang được cập nhật. Vui lòng thử lại sau.',503);
 const written=[];let committed=false,temp;
 try{await lock.writeFile(JSON.stringify({pid:process.pid,created_at:new Date().toISOString()}));const catalog=await read();if(version(catalog)!==expected)fail('Nội dung đã thay đổi ở phiên khác. Vui lòng tải lại trước khi lưu.',409);const previous=JSON.stringify(catalog,null,2);await callback(catalog,written);await fs.mkdir(path.join(dataDir,'history'),{recursive:true});const revision=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID();await fs.writeFile(path.join(dataDir,'history',revision+'.json'),previous,{flag:'wx'});temp=path.join(dataDir,'catalog-'+randomUUID()+'.tmp');await fs.writeFile(temp,JSON.stringify(catalog,null,2),{flag:'wx'});await fs.rename(temp,catalogPath);committed=true;return present(catalog,true)
 }finally{if(!committed)for(const key of written)await fs.unlink(path.join(mediaDir,key)).catch(()=>{});if(temp)await fs.unlink(temp).catch(()=>{});await lock.close();await fs.unlink(lockPath)}
}
async function save(id,input,buffers,actorId){validate(input);if(buffers.length!==input.new_images.length)fail('Danh sách ảnh tải lên không khớp');return mutate(input.version,async(catalog,written)=>{let area=id?catalog.areas.find(a=>a.id===id&&!a.deleted_at):null;if(id&&!area)fail('Không tìm thấy khu vực',404);if(!id&&catalog.areas.filter(a=>!a.deleted_at).length>=50)fail('Tối đa 50 khu vực');if(input.images.some(i=>!area?.images.some(old=>old.id===i.id)))fail('Ảnh không thuộc khu vực này');
 const images=input.images.map(i=>({...area.images.find(old=>old.id===i.id),caption:i.caption.trim()}));if(buffers.length)await fs.mkdir(mediaDir,{recursive:true});for(const [index,buffer] of buffers.entries()){const storage_key=randomUUID()+'.webp';await fs.writeFile(path.join(mediaDir,storage_key),buffer,{flag:'wx'});written.push(storage_key);images.push({id:input.new_images[index].id,caption:input.new_images[index].caption.trim(),storage_key})}
 if(input.image_order)images.sort((a,b)=>input.image_order.indexOf(a.id)-input.image_order.indexOf(b.id));
 const values={category:input.category,name:input.name.trim(),description:input.description.trim(),sort_order:input.sort_order,is_published:input.is_published,cover_image_id:input.cover_image_id,images,updated_at:new Date().toISOString(),updated_by:actorId};if(area)Object.assign(area,values);else catalog.areas.push({id:randomUUID(),deleted_at:null,...values})})}
async function archive(id,expected,restore,actorId){return mutate(expected,async catalog=>{const area=catalog.areas.find(a=>a.id===id);if(!area||Boolean(area.deleted_at)!==restore)fail('Không tìm thấy khu vực',404);if(restore&&catalog.areas.filter(a=>!a.deleted_at).length>=50)fail('Tối đa 50 khu vực');area.deleted_at=restore?null:new Date().toISOString();area.updated_at=new Date().toISOString();area.updated_by=actorId})}
async function resolveMedia(key,admin){if(!/^[a-f0-9-]{36}\.webp$/.test(key))return null;const c=await read();return c.areas.some(a=>(admin||(!a.deleted_at&&a.is_published))&&a.images.some(i=>i.storage_key===key))?path.join(mediaDir,key):null}
module.exports={read,present,save,archive,resolveMedia,mediaDir,dataDir,catalogPath,categories,validate,version,fail};
