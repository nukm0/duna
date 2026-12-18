import type {Metadata} from 'next';
import AdminPanel from './AdminPanel';
export const metadata:Metadata={title:'Админка — Дюна',robots:{index:false,follow:false}};
export default function AdminPage(){return <AdminPanel demo={process.env.NODE_ENV === "development" && process.env.DUNA_ADMIN_DEMO === "1"}/>;}
