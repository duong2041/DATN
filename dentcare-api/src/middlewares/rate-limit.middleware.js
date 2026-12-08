'use strict';
// Single-process protection for the local clinic server; no external service required.
module.exports=({limit=20,windowMs=600000,skipSuccessful=false,now=Date.now}={})=>{
 const buckets=new Map();
 return (req,res,next)=>{
  const time=now();for(const [key,value] of buckets)if(value.until<=time)buckets.delete(key);
  const key=req.ip||req.socket?.remoteAddress||'unknown';let bucket=buckets.get(key);
  if(!bucket){if(buckets.size>=10000)return res.status(429).json({success:false,message:'Hệ thống đang bận. Vui lòng thử lại sau.'});bucket={count:0,until:time+windowMs};buckets.set(key,bucket);}
  if(bucket.count>=limit){res.setHeader('Retry-After',Math.max(1,Math.ceil((bucket.until-time)/1000)));return res.status(429).json({success:false,message:'Bạn đã thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.'});}
  bucket.count++;
  if(skipSuccessful)res.once('finish',()=>{if(res.statusCode<400)bucket.count=Math.max(0,bucket.count-1);});
  next();
 };
};
