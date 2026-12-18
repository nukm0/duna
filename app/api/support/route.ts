export async function POST(req:Request){
 const reply=(message:string,status=400)=>Response.json({message},{status});
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply('Недопустимый источник.',403);
 const body=await req.text();if(body.length>8000)return reply('Сообщение слишком длинное.',413);
 let d;try{d=JSON.parse(body);}catch{return reply('Проверьте данные.');}
 if(!d||d.website||d.consent!=='on'||typeof d.name!=='string'||!d.name.trim()||d.name.length>100||typeof d.contact!=='string'||d.contact.trim().length<6||d.contact.length>150||typeof d.comment!=='string'||!d.comment.trim()||d.comment.length>2000)return reply('Укажите имя, контакт и сообщение.');
 const {RESEND_API_KEY,MAIL_FROM,SUPPORT_EMAIL,ORDER_EMAIL}=process.env;
 const to=SUPPORT_EMAIL||ORDER_EMAIL||'dunaavto@yandex.ru';
 if(!RESEND_API_KEY||!MAIL_FROM)return reply('Отправка через сайт временно недоступна. Напишите нам напрямую на почту.',503);
 try{
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:MAIL_FROM,to:[to],subject:'Дюна · обращение в поддержку',text:[d.name,d.contact,d.comment].join('\n\n')}),signal:AbortSignal.timeout(8000)});
  if(response.ok)return reply('Сообщение отправлено.',200);
 }catch{}
 return reply('Не удалось отправить сообщение. Повторите попытку или напишите на почту.',502);
}
