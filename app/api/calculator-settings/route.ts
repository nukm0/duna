import {getTariffs} from '../../lib/cms';
export const dynamic='force-dynamic';
export async function GET(){try{const t=await getTariffs();return Response.json({operatorPhone:t.operatorPhone,vehicles:t.ftl.map(({id,name,weight,volume})=>({id,name,weight,volume}))},{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({operatorPhone:'00000',vehicles:[]},{status:503});}}
