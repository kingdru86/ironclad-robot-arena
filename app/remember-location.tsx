 'use client';
import {useEffect} from 'react';
export default function RememberLocation({serverId,pilot,destination}:{serverId:string;pilot:number;destination:string}){
 useEffect(()=>{void fetch('/api/play-context',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({serverId,pilot,destination})}).catch(()=>undefined);},[serverId,pilot,destination]);
 return null;
}
