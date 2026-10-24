import {createHmac,timingSafeEqual} from 'node:crypto';
import type {QuoteInput} from './shipment';
export type SignedQuote={input:QuoteInput;total:number;days:number;truckId:string|null;truckName:string|null;tariffVersion:number;expires:number};
function secret(){const key=process.env.DUNA_QUOTE_SECRET;if(!key||key.length<32)throw Error('Подпись расчёта ещё не настроена.');return key;}
export function signQuote(quote:SignedQuote){const payload=Buffer.from(JSON.stringify(quote)).toString('base64url');return payload+'.'+createHmac('sha256',secret()).update('duna-quote:'+payload).digest('base64url');}
export function readQuote(token:unknown):SignedQuote|null{
 if(typeof token!=='string'||token.length>6000)return null;
 try{const [payload,signature,...rest]=token.split('.');if(rest.length||!payload||!signature)return null;const expected=createHmac('sha256',secret()).update('duna-quote:'+payload).digest();const actual=Buffer.from(signature,'base64url');if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;const quote=JSON.parse(Buffer.from(payload,'base64url').toString()) as SignedQuote;if(!Number.isFinite(quote.expires)||quote.expires<Date.now()||quote.expires>Date.now()+3600000||!Number.isFinite(quote.total)||quote.total<0||!Number.isInteger(quote.days)||quote.days<1)return null;return quote;}catch{return null;}
}
