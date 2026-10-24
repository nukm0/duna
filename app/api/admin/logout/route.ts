import {cookies} from 'next/headers';
import {cms} from '../../../lib/cms';
import {adminCookie,sameOrigin} from '../../../lib/admin-session';
export async function POST(req:Request){if(!sameOrigin(req))return Response.json({message:'Недопустимый источник запроса.'},{status:403});const jar=await cookies();const accessToken=jar.get(adminCookie)?.value;jar.delete(adminCookie);if(accessToken)try{await cms('logout',{accessToken});}catch{}return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});}
