import {cookies} from 'next/headers';
import {CmsError} from './cms';
export const adminCookie='duna_admin_session';
export async function adminAccessToken(){const token=(await cookies()).get(adminCookie)?.value;if(!token)throw new CmsError('Войдите в админку.',401);return token;}
export function sameOrigin(req:Request){return req.headers.get('origin')===new URL(req.url).origin;}
export function apiError(error:unknown){const status=error instanceof CmsError?error.status:503;return Response.json({message:error instanceof Error?error.message:'Сервис временно недоступен.'},{status,headers:{'Cache-Control':'no-store'}});}
