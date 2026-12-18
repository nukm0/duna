"use client";
import {useRef,useState,type FormEvent} from 'react';
export default function Support(){
 const dialog=useRef<HTMLDialogElement>(null),[message,setMessage]=useState(''),[sent,setSent]=useState(false),[busy,setBusy]=useState(false);
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;setBusy(true);setMessage('');
  const data=Object.fromEntries(new FormData(e.currentTarget));
  try{const r=await fetch('/api/support',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await r.json() as {message:string};setMessage(result.message);setSent(r.ok);}catch{setMessage('Не удалось отправить сообщение.');}finally{setBusy(false);}
 }
 return <><button type="button" className="support-trigger" onClick={()=>{setMessage('');setSent(false);dialog.current?.showModal();}}>Поддержка</button><dialog ref={dialog} className="shipment-dialog" aria-labelledby="support-title"><button type="button" className="close" aria-label="Закрыть поддержку" onClick={()=>dialog.current?.close()}>×</button><h2 id="support-title">Поддержка</h2>{!sent&&<form onSubmit={send}><label>Ваше имя<input name="name" required maxLength={100} autoComplete="name"/></label><label>Телефон или email<input name="contact" required minLength={6} maxLength={150}/></label><label>Ваш вопрос<textarea name="comment" required maxLength={2000}/></label><label className="honeypot" aria-hidden="true">Не заполняйте<input name="website" tabIndex={-1} autoComplete="off"/></label><label className="consent"><input name="consent" type="checkbox" required/>Согласен на обработку данных для ответа</label><button className="button shipment-order" disabled={busy}>{busy?'Отправляем…':'Отправить сообщение'}</button></form>}{message&&<p className={sent?'shipment-success':'shipment-error'} role="status">{message}</p>}<p>Почта: <a href="mailto:dunaavto@yandex.ru">dunaavto@yandex.ru</a></p></dialog></>;
}
