import {getTariffs} from '../../lib/cms';
import {calculateShipment,validQuoteInput} from '../../lib/shipment';
import {signQuote} from '../../lib/quote-signature';
export const runtime='nodejs';
export async function POST(req:Request){
 if(req.headers.get('origin')!==new URL(req.url).origin)return Response.json({message:'Недопустимый источник запроса.'},{status:403});
 const text=await req.text();if(text.length>5000)return Response.json({message:'Слишком большой запрос.'},{status:413});
 let input;try{input=JSON.parse(text);}catch{return Response.json({message:'Проверьте данные расчёта.'},{status:400});}
 if(!validQuoteInput(input))return Response.json({message:'Проверьте города, дату и параметры груза.'},{status:400});
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 if(input.date<today||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date)return Response.json({message:'Выберите корректную дату подачи, не раньше сегодняшней.'},{status:400});
 try{const tariffs=await getTariffs();const result=calculateShipment(input,tariffs);if(result.requiresFtl)return Response.json({requiresFtl:true});const quote={input,total:result.total,days:result.days,truckId:result.truckId,truckName:result.truckName,tariffVersion:tariffs.version,expires:Date.now()+1800000};return Response.json({quote,token:signQuote(quote)},{headers:{'Cache-Control':'no-store'}});}catch(error){return Response.json({message:error instanceof Error?error.message:'Требуется расчёт оператора.',operator:true},{status:503});}
}
