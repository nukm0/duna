// Deployment replaces this marker with the SHA-256 of a server-only bridge token.
const EXPECTED_HASH='__BRIDGE_TOKEN_SHA256__';
const base=Deno.env.get('SUPABASE_URL')!,service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!;
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
async function rest(path:string,options:RequestInit={}){const r=await fetch(base+'/rest/v1/'+path,{...options,headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',...(options.headers??{})}});if(!r.ok)throw Error('Database request failed');return r;}
async function rows(path:string){return (await rest(path)).json();}
async function isAdmin(token:unknown){if(typeof token!=='string'||token.length>8000)return false;const r=await fetch(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:'Bearer '+token}});if(!r.ok)return false;const u=await r.json();return (await rows('duna_admins?select=id&id=eq.'+encodeURIComponent(u.id))).length===1;}
Deno.serve(async(req:Request)=>{
 if(req.method!=='POST')return response({message:'Method not allowed'},405);
 const key=(req.headers.get('authorization')??'').replace(/^Bearer /,'');if(key.length<32||key.length>256)return response({message:'Unauthorized'},401);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)))).map(b=>b.toString(16).padStart(2,'0')).join('');let diff=hash.length^EXPECTED_HASH.length;for(let i=0;i<hash.length;i++)diff|=hash.charCodeAt(i)^(EXPECTED_HASH.charCodeAt(i)||0);if(diff)return response({message:'Unauthorized'},401);
 const text=await req.text();if(text.length>65536)return response({message:'Too large'},413);let d;try{d=JSON.parse(text);}catch{return response({message:'Invalid JSON'},400);}
 try{
  if(d.action==='settings'){const r=await rows('duna_settings?select=data,version&id=eq.main');if(!r[0])return response({message:'Тарифы не настроены.'},503);return response({data:{...r[0].data,version:r[0].version}});}
  if(d.action==='bootstrap'){
   if((await rows('duna_admins?select=id&limit=1')).length)return response({message:'Администратор уже создан.'},409);
   if(typeof d.password!=='string'||d.password.length<16||d.password.length>128)return response({message:'Invalid password'},400);
   const email='admin-duna@'+new URL(base).hostname.split('.')[0]+'.invalid';
   const r=await fetch(base+'/auth/v1/admin/users',{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify({email,password:d.password,email_confirm:true,app_metadata:{application:'duna'}})});
   if(!r.ok)return response({message:'Не удалось создать администратора.'},502);const user=await r.json();
   try{await rest('duna_admins',{method:'POST',body:JSON.stringify({id:user.id,email})});}catch(error){await fetch(base+'/auth/v1/admin/users/'+encodeURIComponent(user.id),{method:'DELETE',headers:{apikey:service,Authorization:'Bearer '+service}});throw error;}
   return response({created:true});
  }
  if(d.action==='login'){
   if(typeof d.password!=='string'||d.password.length>128)return response({message:'Неверный пароль.'},401);
   const admins=await rows('duna_admins?select=email&limit=1');if(!admins[0])return response({message:'Администратор ещё не создан.'},503);
   const r=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email:admins[0].email,password:d.password})});
   if(!r.ok)return response({message:'Неверный пароль или слишком много попыток. Попробуйте позже.'},401);const auth=await r.json();if(!await isAdmin(auth.access_token))return response({message:'Доступ запрещён.'},403);return response({accessToken:auth.access_token,expiresIn:Math.min(auth.expires_in??3600,3600)});
  }
  if(d.action==='create_order'){
   if(typeof d.requestId!=='string'||!/^[-a-f0-9]{36}$/i.test(d.requestId)||!d.order||typeof d.order!=='object')return response({message:'Invalid order'},400);
   const r=await rest('duna_orders?on_conflict=request_key',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({request_key:d.requestId,data:d.order})});const inserted=await r.json();if(inserted[0])return response({created:true,order:inserted[0]});const existing=await rows('duna_orders?select=id,created_at,data&request_key=eq.'+encodeURIComponent(d.requestId));if(!existing[0])throw Error('Order not saved');return response({created:false,order:existing[0]});
  }
  if(!await isAdmin(d.accessToken))return response({message:'Войдите в админку.'},401);
  if(d.action==='admin_orders'){const offset=Number.isInteger(d.offset)?Math.max(0,Math.min(d.offset,1000000)):0;const r=await rest('duna_orders?select=id,created_at,data&order=created_at.desc&limit=50&offset='+offset,{headers:{Prefer:'count=exact'}});return response({orders:await r.json(),total:Number((r.headers.get('content-range')??'0/0').split('/')[1])||0});}
  if(d.action==='save_settings'){
   if(!Number.isInteger(d.expectedVersion)||!d.data||typeof d.data!=='object')return response({message:'Invalid settings'},400);
   const next=d.expectedVersion+1;const r=await rest('duna_settings?id=eq.main&version=eq.'+d.expectedVersion,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({data:{...d.data,version:next},version:next,updated_at:new Date().toISOString()})});if(!(await r.json()).length)return response({message:'Тарифы уже изменены. Обновите страницу.'},409);return response({version:next});
  }
  if(d.action==='logout'){await fetch(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:anon,Authorization:'Bearer '+d.accessToken}});return response({ok:true});}
  if(d.action==='admin_session')return response({ok:true});
  return response({message:'Unknown action'},400);
 }catch{return response({message:'Не удалось выполнить операцию с базой.'},503);}
});
