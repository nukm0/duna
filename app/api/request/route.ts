import {cms,cmsConfigured,getTariffs} from '../../lib/cms';
import {readQuote} from '../../lib/quote-signature';
import {validQuoteInput,bodyNames,loadingNames} from '../../lib/shipment';
import {callbackInput,notifyOrder,type OrderData,type OrderRecord} from '../../lib/orders';
export const runtime='nodejs';
export async function POST(req:Request){
 const reply=(message:string,status=400)=>Response.json({message},{status,headers:{'Cache-Control':'no-store'}});
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply('Недопустимый источник запроса.',403);
 const text=await req.text();if(text.length>16000)return reply('Слишком большой запрос.',413);let d;try{d=JSON.parse(text);}catch{return reply('Проверьте данные заявки.');}
 if(!d||typeof d!=='object'||typeof d.callback!=='boolean'||typeof d.requestId!=='string'||!/^([a-f0-9]{8}-){1}[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(d.requestId)||d.website)return reply('Проверьте данные заявки.');
 if(typeof d.name!=='string'||!d.name.trim()||d.name.length>100||typeof d.phone!=='string'||!/^[-+()\d\s]{6,30}$/.test(d.phone)||d.consent!=='on'||typeof d.comment!=='string'||d.comment.length>2000||typeof d.email!=='string'||d.email.length>150||(!d.callback&&!d.email)||Boolean(d.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)))return reply('Проверьте имя, телефон, email и согласие.');
 const quote=d.callback?null:readQuote(d.token);if(!d.callback&&(!quote||!validQuoteInput(quote.input)))return reply('Срок расчёта истёк. Рассчитайте стоимость заново.',410);
 const input=quote?.input??callbackInput(d.input);if(!input)return reply('Проверьте маршрут и параметры груза.');
 const volume=typeof input.volume==='number'&&Number.isFinite(input.volume)&&input.volume>0&&input.volume<=115?input.volume:null;
 const pallets=typeof input.pallets==='number'&&Number.isInteger(input.pallets)&&input.pallets>0&&input.pallets<=10000?input.pallets:null;
 const date=typeof input.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(input.date)?input.date:'';
 if([d.pickupAddress,d.deliveryAddress].some(v=>v!==undefined&&(typeof v!=='string'||v.length>300)))return reply('Проверьте адреса.');
 const order:OrderData={from:input.from??'',to:input.to??'',pickupAddress:(d.pickupAddress||'').trim(),deliveryAddress:(d.deliveryAddress||'').trim(),mode:input.mode!,weight:input.weight!,volume:input.mode==='ftl'?volume:null,pallets:input.mode==='ltl'?pallets:null,date,body:input.mode==='ftl'&&input.body?bodyNames[input.body]??null:null,loading:input.mode==='ftl'&&input.loading?loadingNames[input.loading]??null:null,truck:quote?.truckName??null,km:quote?.input.km??null,price:quote?.total??null,days:quote?.days??null,tariffVersion:quote?.tariffVersion??null,operator:d.callback,name:d.name.trim(),phone:d.phone.trim(),email:d.email.trim(),comment:d.comment.trim()};
 if(!cmsConfigured())return Response.json({localOrder:{id:d.requestId,created_at:new Date().toISOString(),data:order}},{headers:{'Cache-Control':'no-store'}});
 try{const tariffs=await getTariffs();const saved=await cms<{created:boolean;order:OrderRecord}>('create_order',{requestId:d.requestId,order});if(saved.created)await notifyOrder(saved.order,tariffs.managerEmail);return reply('Заявка №'+saved.order.id.slice(0,8).toUpperCase()+' сохранена. Менеджер свяжется с вами для согласования перевозки.',200);}catch(error){return reply('Приём заявок временно недоступен. Попробуйте ещё раз или позвоните оператору.',503);}
}
