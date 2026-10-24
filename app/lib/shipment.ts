export const bodies=['tent','van','flatbed'] as const;
export const bodyNames={tent:'Тент',van:'Фургон',flatbed:'Борт'};
export const loadingNames={rear:'Задняя',side:'Боковая',top:'Верхняя'};
export type Body=typeof bodies[number];
export type Tariffs={version:number;dailyKm:number;operatorPhone:string;managerEmail:string;ftl:{id:string;name:string;weight:number;volume:number|null;minimum:number;rates:Record<Body,number>}[];ltl:{pallets:number;weight:number;price:number}[];bands:{maxKm:number;coefficient:number}[]};
export const defaultTariffs:Tariffs={version:1,dailyKm:750,operatorPhone:'00000',managerEmail:'00000',ftl:[
{id:'2t',name:'2 тонны',weight:2000,volume:10,minimum:3000,rates:{tent:54,van:54,flatbed:54}},
{id:'3t',name:'3 тонны',weight:3000,volume:25,minimum:5000,rates:{tent:70,van:70,flatbed:70}},
{id:'5t',name:'5 тонн',weight:5000,volume:36,minimum:7000,rates:{tent:94,van:94,flatbed:94}},
{id:'10t',name:'10 тонн',weight:10000,volume:45,minimum:10000,rates:{tent:130,van:130,flatbed:130}},
{id:'15t',name:'15 тонн',weight:15000,volume:null,minimum:14000,rates:{tent:150,van:150,flatbed:150}},
{id:'20t',name:'20 тонн',weight:20000,volume:115,minimum:17000,rates:{tent:160,van:160,flatbed:160}}],
ltl:[{pallets:1,weight:100,price:6000},{pallets:1,weight:300,price:9000},{pallets:2,weight:500,price:11000},{pallets:3,weight:1000,price:15000},{pallets:5,weight:2000,price:27000},{pallets:10,weight:5000,price:40000}],bands:[{maxKm:10,coefficient:1},{maxKm:45,coefficient:2.85},{maxKm:100,coefficient:2},{maxKm:150,coefficient:1.3},{maxKm:300,coefficient:1.2},{maxKm:15000,coefficient:1}]};
export function validTariffs(x:unknown):x is Tariffs{
 if(!x||typeof x!=='object')return false;const t=x as Tariffs;
 const positive=(n:number)=>Number.isFinite(n)&&n>0&&n<=1e8;
 if(!Number.isInteger(t.version)||!positive(t.version)||!positive(t.dailyKm)||t.dailyKm>3000||typeof t.operatorPhone!=='string'||!/^[+\d\s()-]{3,40}$/.test(t.operatorPhone)||typeof t.managerEmail!=='string'||(t.managerEmail!=='00000'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.managerEmail)))return false;
 if(!Array.isArray(t.ftl)||t.ftl.length!==6||!t.ftl.every((r,i)=>r.id===defaultTariffs.ftl[i].id&&r.name===defaultTariffs.ftl[i].name&&r.weight===defaultTariffs.ftl[i].weight&&r.volume===defaultTariffs.ftl[i].volume&&positive(r.minimum)&&r.rates&&bodies.every(b=>positive(r.rates[b]))))return false;
 if(!Array.isArray(t.ltl)||t.ltl.length!==6||!t.ltl.every((r,i)=>Number.isInteger(r.pallets)&&r.pallets>=1&&r.pallets<=10&&positive(r.weight)&&r.weight<=5000&&positive(r.price)&&(i===0||(r.pallets>=t.ltl[i-1].pallets&&r.weight>=t.ltl[i-1].weight))))return false;
 return Array.isArray(t.bands)&&t.bands.length===6&&t.bands.every((b,i)=>positive(b.maxKm)&&b.maxKm<=15000&&positive(b.coefficient)&&b.coefficient<=10&&(i===0?b.maxKm===10:b.maxKm>t.bands[i-1].maxKm))&&t.bands[5].maxKm===15000;
}
export type QuoteInput={mode:'ftl'|'ltl';from:string;to:string;weight:number;volume:number;pallets:number;date:string;truckId:string;body:Body;loading:keyof typeof loadingNames;km:number};
export function deliveryDays(km:number,dailyKm=750){if(!Number.isFinite(km)||km<=0||!Number.isFinite(dailyKm)||dailyKm<=0)throw Error('Некорректное расстояние.');return Math.max(1,Math.ceil(km/dailyKm));}
export function calculateShipment(input:QuoteInput,t:Tariffs=defaultTariffs){
 if(!Number.isFinite(input.km)||input.km<=0||input.km>15000||!Number.isFinite(input.weight)||input.weight<=0)throw Error('Проверьте расстояние и вес груза.');
 const coefficient=t.bands.find(b=>input.km<=b.maxKm)!.coefficient;
 const days=deliveryDays(input.km,t.dailyKm);
 if(input.mode==='ltl'){
  if(!Number.isInteger(input.pallets)||input.pallets<1)throw Error('Укажите количество паллет.');
  if(input.weight>5000||input.pallets>10)return {requiresFtl:true as const};
  const tier=t.ltl.find(r=>input.pallets<=r.pallets&&input.weight<=r.weight);
  if(!tier)return {requiresFtl:true as const};
  return {requiresFtl:false as const,total:Math.round(tier.price*coefficient),days,truckId:null,truckName:null};
 }
 if(!Number.isFinite(input.volume)||input.volume<=0||input.volume>115||!bodies.includes(input.body))throw Error('Проверьте объём и тип кузова.');
 const truck=input.truckId==='auto'?t.ftl.find(r=>input.weight<=r.weight&&(r.volume===null||input.volume<=r.volume)):t.ftl.find(r=>r.id===input.truckId);
 if(!truck||input.weight>truck.weight||(truck.volume!==null&&input.volume>truck.volume))throw Error('Подберите машину, подходящую по весу и объёму.');
 return {requiresFtl:false as const,total:Math.max(truck.minimum,Math.round(input.km*truck.rates[input.body]*coefficient)),days,truckId:truck.id,truckName:truck.name};
}
export function validQuoteInput(x:unknown):x is QuoteInput{
 if(!x||typeof x!=='object')return false;const q=x as QuoteInput;
 return ['ftl','ltl'].includes(q.mode)&&typeof q.from==='string'&&q.from.trim().length>0&&q.from.length<=150&&typeof q.to==='string'&&q.to.trim().length>0&&q.to.length<=150&&Number.isFinite(q.weight)&&q.weight>0&&q.weight<=(q.mode==='ltl'?1000000:20000)&&Number.isFinite(q.km)&&q.km>0&&q.km<=15000&&typeof q.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(q.date)&&!Number.isNaN(Date.parse(q.date+'T12:00:00Z'))&&bodies.includes(q.body)&&['rear','side','top'].includes(q.loading)&&typeof q.truckId==='string'&&(q.truckId==='auto'||defaultTariffs.ftl.some(t=>t.id===q.truckId))&&(q.mode==='ltl'?Number.isInteger(q.pallets)&&q.pallets>=1&&q.pallets<=10000:Number.isFinite(q.volume)&&q.volume>0&&q.volume<=115);
}
export function russianDays(days:number){return days+' '+(days%10===1&&days%100!==11?'день':days%10>=2&&days%10<=4&&(days%100<12||days%100>14)?'дня':'дней');}
