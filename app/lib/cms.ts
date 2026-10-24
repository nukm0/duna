import {defaultTariffs,validTariffs,type Tariffs} from './shipment';
export function cmsConfigured(){return Boolean(process.env.DUNA_CMS_URL&&process.env.DUNA_CMS_TOKEN);}
export class CmsError extends Error{constructor(message:string,public status=503){super(message);}}
export async function cms<T>(action:string,data:Record<string,unknown>={}):Promise<T>{
 if(!cmsConfigured())throw new CmsError('Хранилище заявок ещё не подключено.');
 const response=await fetch(process.env.DUNA_CMS_URL!,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.DUNA_CMS_TOKEN!},body:JSON.stringify({action,...data}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const result=await response.json().catch(()=>({message:'Не удалось связаться с хранилищем.'})) as {message?:string};
 if(!response.ok)throw new CmsError(result.message||'Не удалось выполнить операцию.',response.status);
 return result as unknown as T;
}
export async function getTariffs():Promise<Tariffs>{
 if(!cmsConfigured())return structuredClone(defaultTariffs);
 const result=await cms<{data:Tariffs}>('settings');if(!validTariffs(result.data))throw new CmsError('Тарифы временно недоступны.');return result.data;
}
