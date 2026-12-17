export const runtime='nodejs';
type Suggestion={title?:{text?:string};subtitle?:{text?:string};address?:{formatted_address?:string;component?:Array<{name:string;kind:string[]}>}};
const normalise=(s:string)=>s.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/^(город|г\.)\s*/,'').replace(/[\s–—-]+/g,'').trim();
export async function GET(req:Request){
 const params=new URL(req.url).searchParams,city=params.get('city')?.trim(),q=params.get('q')?.trim();
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
 if(!city||city.length>150||!q||q.length>200)return reply({cities:[]},400);
 const key=process.env.YANDEX_SUGGEST_API_KEY||process.env.YANDEX_MAPS_API_KEY;
 if(!key)return reply({message:'Подсказки адресов пока недоступны. Введите адрес вручную.'},503);
 try{
  const url=new URL('https://suggest-maps.yandex.ru/v1/suggest');url.search=new URLSearchParams({apikey:key,text:city+', '+q,types:'street,house',results:'10',lang:'ru_RU',highlight:'0',print_address:'1'}).toString();
  const response=await fetch(url,{signal:AbortSignal.timeout(8000),cache:'no-store'});
  if(!response.ok)return reply({message:'Подсказки временно недоступны. Введите адрес вручную.'},502);
  const data=await response.json() as {results?:Suggestion[]};const target=normalise(city.split(',')[0]);
  const cities=(data.results??[]).filter(p=>p.address?.component?.some(c=>c.kind.some(k=>['LOCALITY','PROVINCE'].includes(k.toUpperCase()))&&normalise(c.name)===target)).map(p=>({name:p.address?.component?.filter(c=>c.kind.some(k=>["STREET","HOUSE"].includes(k.toUpperCase()))).map(c=>c.name).join(", ")||p.title?.text||p.address!.formatted_address!,region:p.subtitle?.text||city,value:p.address?.formatted_address||[p.title?.text,p.subtitle?.text].filter(Boolean).join(', ')})).filter((p,i,all)=>p.name&&all.findIndex(v=>v.value===p.value)===i);
  return reply({cities});
 }catch{return reply({message:'Не удалось загрузить адреса. Можно ввести вручную.'},502);}
}
