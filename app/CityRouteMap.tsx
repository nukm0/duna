"use client";
import {useEffect,useRef,useState} from 'react';
import {loadMaps,type YMap,type MultiRoute} from './RouteMap';
import {mapDistanceKm} from './map-distance';
type Props={from:string;to:string;requestId:number;onRoute:(km:number)=>void;onError:()=>void};
export default function CityRouteMap(props:Props){
 const node=useRef<HTMLDivElement>(null),map=useRef<YMap|null>(null),api=useRef<Awaited<ReturnType<typeof loadMaps>>|null>(null),route=useRef<MultiRoute|null>(null),seq=useRef(0),lastRequest=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null),latest=useRef(props);latest.current=props;
 const [ready,setReady]=useState(false),[loadError,setLoadError]=useState(false),[distance,setDistance]=useState<number|null>(null);
 useEffect(()=>{let cancelled=false;loadMaps().then(ymaps=>{if(cancelled||!node.current)return;api.current=ymaps;map.current=new ymaps.Map(node.current,{center:[62,37],zoom:4,controls:['zoomControl','fullscreenControl']});map.current.behaviors.enable(['scrollZoom','multiTouch','drag','dblClickZoom']);setReady(true);}).catch(()=>{if(!cancelled)setLoadError(true);});return()=>{cancelled=true;seq.current++;if(timer.current)clearTimeout(timer.current);map.current?.destroy();map.current=null;};},[]);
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
   const current=new api.current.multiRouter.MultiRoute({referencePoints:points as [number,number][],params:{routingMode:'auto',results:1,avoidTrafficJams:false}},{boundsAutoApply:true,routeActiveStrokeColor:'#a32be2',routeActiveStrokeWidth:5,wayPointStartIconFillColor:'#a32be2',wayPointFinishIconFillColor:'#a32be2'});route.current=current;
   const update=()=>{if(request!==seq.current||finished)return;const metres=current.getActiveRoute()?.properties.get('distance')?.value;if(!metres||!Number.isFinite(metres))return;finished=true;if(timer.current)clearTimeout(timer.current);const km=mapDistanceKm(metres);setDistance(km);latest.current.onRoute(km);};
   current.model.events.add('requestsuccess',update);current.events.add('activeroutechange',update);current.model.events.add('requestfail',fail);map.current.geoObjects.add(current);
  }).catch(fail);
 },[props.requestId,ready,loadError]);
 return <div className="city-route-map"><div ref={node} className="city-map-canvas" aria-label="Маршрут между центрами городов на Яндекс Картах"/>{distance!==null&&<p className="route-caption">{props.from} → {props.to} <span>{distance.toLocaleString('ru-RU')} км</span></p>}</div>;
}

