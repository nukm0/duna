import {timingSafeEqual} from 'node:crypto';
import {cookies} from 'next/headers';
import {cms,cmsConfigured} from '../../../lib/cms';
import {adminCookie,sameOrigin,apiError} from '../../../lib/admin-session';
export const runtime='nodejs';
const attempts=new Map<string,{count:number;until:number}>();
export async function POST(req:Request){
 if(!sameOrigin(req))return Response.json({message:'Недопустимый источник запроса.'},{status:403});
 const ip=req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown';const now=Date.now();const entry=attempts.get(ip);if(entry&&entry.until>now&&entry.count>=10)return Response.json({message:'Слишком много попыток. Попробуйте через 15 минут.'},{status:429,headers:{'Retry-After':'900'}});if(attempts.size>1000)for(const [key,value] of attempts)if(value.until<now)attempts.delete(key);attempts.set(ip,{count:entry&&entry.until>now?entry.count+1:1,until:entry&&entry.until>now?entry.until:now+900000});
 const text=await req.text();if(text.length>1000)return Response.json({message:'Неверный пароль.'},{status:400});let d;try{d=JSON.parse(text);}catch{return Response.json({message:'Проверьте пароль.'},{status:400});}if(typeof d.password!=='string'||d.password.length>128)return Response.json({message:'Проверьте пароль.'},{status:400});
 if(d.login!=='admin')return Response.json({message:'Неверный логин или пароль.'},{status:401});
 if(!cmsConfigured()){
  const password=process.env.DUNA_LOCAL_ADMIN_PASSWORD;
  if(!password||password.length<16)return Response.json({message:'Пароль кабинета пока не настроен.'},{status:503});
  const a=Buffer.from(d.password),b=Buffer.from(password);
  if(a.length!==b.length||!timingSafeEqual(a,b))return Response.json({message:'Неверный логин или пароль.'},{status:401});
  attempts.delete(ip);return Response.json({ok:true,local:true},{headers:{'Cache-Control':'no-store'}});
 }
 try{const result=await cms<{accessToken:string;expiresIn:number}>('login',{password:d.password});(await cookies()).set(adminCookie,result.accessToken,{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/',maxAge:result.expiresIn});attempts.delete(ip);return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});}catch(error){return apiError(error);}
}
