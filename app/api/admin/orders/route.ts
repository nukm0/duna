import {cms} from '../../../lib/cms';
import {adminAccessToken,apiError} from '../../../lib/admin-session';
export const dynamic='force-dynamic';
export async function GET(req:Request){try{const accessToken=await adminAccessToken();const offset=Math.max(0,Number(new URL(req.url).searchParams.get('offset'))||0);return Response.json(await cms('admin_orders',{accessToken,offset}),{headers:{'Cache-Control':'no-store'}});}catch(error){return apiError(error);}}
