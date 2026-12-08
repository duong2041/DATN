'use strict';
const multer=require('multer'),sharp=require('sharp'),path=require('path');
const {fail}=require('../services/doctor-profile.service');
const types={'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:11,fields:1,fieldSize:250000,parts:12},fileFilter(req,file,cb){if(types[path.extname(file.originalname).toLowerCase()]!==file.mimetype||!Object.values(types).includes(file.mimetype))return cb(Object.assign(new Error('Chỉ nhận ảnh JPG, PNG hoặc WebP tối đa 5 MB'),{status:400}));cb(null,true)}}).fields([{name:'avatar',maxCount:1},{name:'documents',maxCount:10}]);
async function normalize(file){
 try{const source=sharp(file.buffer,{limitInputPixels:24000000,failOn:'warning'}),meta=await source.metadata();if(!['jpeg','png','webp'].includes(meta.format)||meta.pages>1)fail('Chỉ nhận ảnh tĩnh JPG, PNG hoặc WebP');if('image/'+meta.format!==file.mimetype)fail('Định dạng nội dung ảnh không khớp');return await source.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).webp({quality:88}).toBuffer();}catch(e){if(e.status)throw e;fail('Ảnh bị hỏng, không đúng định dạng hoặc vượt 24 triệu điểm ảnh');}
}
module.exports={upload,normalize};
