"use client";
import {useEffect,useRef,useState} from 'react';
import {loadMaps,type YMap,type MultiRoute} from './RouteMap';
import {mapDistanceKm} from './map-distance';
type Props={pickup:string;delivery:string;from:string;to:string;requestId:number;onRoute:(km:number)=>void;onError:()=>void};
export default function CityRouteMap(props:Props){
 const node=useRef<HTMLDivElement>(null),map=useRef<YMap|null>(null),api=useRef<Awaited<ReturnType<typeof loadMaps>>|null>(null),route=useRef<MultiRoute|null>(null),seq=useRef(0),lastRequest=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null),latest=useRef(props);latest.current=props;
 const [pinError,setPinError]=useState(false);
 const [ready,setReady]=useState(false),[loadError,setLoadError]=useState(false),[distance,setDistance]=useState<number|null>(null);
 useEffect(()=>{let cancelled=false;loadMaps().then(ymaps=>{if(cancelled||!node.current)return;api.current=ymaps;map.current=new ymaps.Map(node.current,{center:[62,37],zoom:4,controls:['zoomControl','fullscreenControl']});map.current.behaviors.enable(['scrollZoom','multiTouch','drag','dblClickZoom']);setReady(true);}).catch(()=>{if(!cancelled)setLoadError(true);});return()=>{cancelled=true;seq.current++;if(timer.current)clearTimeout(timer.current);map.current?.destroy();map.current=null;};},[]);
 useEffect(()=>{
  const currentMap=map.current, ymaps=api.current;
  if(!ready||!currentMap||!ymaps)return;
  let cancelled=false;
  const markers:unknown[]=[];let preview:MultiRoute|undefined;
  setPinError(false);
  const inputs=[{address:props.pickup,label:'Погрузка',city:props.from},{address:props.delivery,label:'Выгрузка',city:props.to}].filter(p=>p.address);
  Promise.allSettled(inputs.map(async p=>{
   const result=await ymaps.geocode(p.address,{results:1});
   const object=result.geoObjects.get(0);
   const name=(s:string)=>s.split(',')[0].trim().toLocaleLowerCase('ru-RU').replace(/ё/g,'е');
   if(!object?.getLocalities().some(city=>name(city)===name(p.city)))throw Error('Unknown location');
   return {...p,point:object.geometry.getCoordinates()};
  })).then(results=>{
   if(cancelled||map.current!==currentMap)return;
   setPinError(results.some(r=>r.status==='rejected'));
   const points=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
   for(const {point,label} of points){
    const marker=new ymaps.Placemark(point,{iconCaption:label},{preset:label==='Погрузка'?'islands#violetIcon':'islands#pinkIcon'});
    markers.push(marker);currentMap.geoObjects.add(marker);
   }
   if(points.length===1)currentMap.setCenter(points[0].point,15);
   if(points.length>1){
    preview=new ymaps.multiRouter.MultiRoute({referencePoints:points.map(p=>p.point),params:{routingMode:'auto',results:1,avoidTrafficJams:false}},{boundsAutoApply:true,routeActiveStrokeColor:'#343a42',routeActiveStrokeWidth:5,wayPointVisible:false});
    currentMap.geoObjects.add(preview);
    const [a,b]=points.map(p=>p.point);const span=Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));
    currentMap.setCenter([(a[0]+b[0])/2,(a[1]+b[1])/2],Math.min(15,Math.max(2,Math.floor(Math.log2(60/Math.max(.001,span))))));
   }
  });
  return()=>{cancelled=true;if(map.current===currentMap){markers.forEach(marker=>currentMap.geoObjects.remove(marker));if(preview)currentMap.geoObjects.remove(preview);}};
 },[ready,props.pickup,props.delivery,props.from,props.to]);
 useEffect(()=>{seq.current++;if(timer.current)clearTimeout(timer.current);if(route.current&&map.current)map.current.geoObjects.remove(route.current);route.current=null;setDistance(null);},[props.from,props.to]);
 useEffect(()=>{
  if(!props.requestId||lastRequest.current===props.requestId)return;
  if(loadError){lastRequest.current=props.requestId;latest.current.onError();return;}
  if(!ready||!api.current||!map.current)return;
  lastRequest.current=props.requestId;const request=++seq.current;setDistance(null);
  if(route.current)map.current.geoObjects.remove(route.current);
  let finished=false;
  const fail=()=>{if(request!==seq.current||finished)return;finished=true;if(timer.current)clearTimeout(timer.current);latest.current.onError();};
  timer.current=setTimeout(fail,25000);
  Promise.all([api.current.geocode(latest.current.from,{results:1,kind:'locality'}),api.current.geocode(latest.current.to,{results:1,kind:'locality'})]).then(results=>{
   if(request!==seq.current||finished||!api.current||!map.current)return;
   const normalise=(value:string)=>value.split(',')[0].toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/^(город|г\.)\s*/,'').replace(/[\s–—-]+/g,'').trim();
   const names=[latest.current.from,latest.current.to];
   if(results.some((r,i)=>!r.geoObjects.get(0)?.getLocalities().some(name=>normalise(name)===normalise(names[i])))){fail();return;}
   const points=results.map(r=>r.geoObjects.get(0)?.geometry.getCoordinates());if(points.some(p=>!p)){fail();return;}
   const current=new api.current.multiRouter.MultiRoute({referencePoints:points as [number,number][],params:{routingMode:'auto',results:1,avoidTrafficJams:false}},{visible:!latest.current.pickup||!latest.current.delivery,boundsAutoApply:!latest.current.pickup||!latest.current.delivery,routeActiveStrokeColor:'#a32be2',routeActiveStrokeWidth:5,wayPointStartIconFillColor:'#a32be2',wayPointFinishIconFillColor:'#a32be2'});route.current=current;
   const update=()=>{if(request!==seq.current||finished)return;const metres=current.getActiveRoute()?.properties.get('distance')?.value;if(!metres||!Number.isFinite(metres))return;finished=true;if(timer.current)clearTimeout(timer.current);const km=mapDistanceKm(metres);setDistance(km);latest.current.onRoute(km);};
   current.model.events.add('requestsuccess',update);current.events.add('activeroutechange',update);current.model.events.add('requestfail',fail);map.current.geoObjects.add(current);
  }).catch(fail);
 },[props.requestId,ready,loadError]);
 return <div className="city-route-map"><div ref={node} className="city-map-canvas" aria-label="Адреса и маршрут на Яндекс Картах"/>{(pinError||loadError)&&<p className="shipment-error" role="status">Не удалось показать адрес на карте. Проверьте название улицы и номер дома.</p>}{distance!==null&&<p className="route-caption">{props.from} → {props.to} <span>{distance.toLocaleString('ru-RU')} км</span></p>}</div>;
}

