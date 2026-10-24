import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GET} from '../app/api/addresses/route.ts';
test('one-letter address query includes selected city and excludes other cities',async()=>{
 const previous=globalThis.fetch,key=process.env.YANDEX_SUGGEST_API_KEY;process.env.YANDEX_SUGGEST_API_KEY='test-only';
 try{globalThis.fetch=async url=>{assert.equal(url.searchParams.get('text'),'Мурманск, Л');assert.equal(url.searchParams.get('types'),'street,house');return Response.json({results:[{title:{text:'улица Ленина'},address:{formatted_address:'Мурманск, улица Ленина',component:[{name:'Мурманск',kind:['LOCALITY']}]}},{title:{text:'улица Ленина'},address:{component:[{name:'Москва',kind:['LOCALITY']}]}}]});};
 const response=await GET(new Request('http://localhost/api/addresses?city='+encodeURIComponent('Мурманск')+'&q='+encodeURIComponent('Л')));assert.equal(response.status,200);const data=await response.json();assert.equal(data.cities.length,1);assert.equal(data.cities[0].value,'Мурманск, улица Ленина');
 }finally{globalThis.fetch=previous;if(key===undefined)delete process.env.YANDEX_SUGGEST_API_KEY;else process.env.YANDEX_SUGGEST_API_KEY=key;}
});
test('address lookup requires city',async()=>{const response=await GET(new Request('http://localhost/api/addresses?q=a'));assert.equal(response.status,400);});
