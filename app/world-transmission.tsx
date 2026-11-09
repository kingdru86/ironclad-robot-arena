'use client';
import { useEffect,useState } from 'react';
import './world-transmission.css';
type Transmission={id:string;title:string;body:string;occurredAt:string};
export default function WorldTransmission({serverId}:{serverId:string}){
 const [visible,setVisible]=useState<Transmission|null>(null);
 useEffect(()=>{
  let mounted=true;
  const key='ironclad-world-transmission:'+serverId;
  async function check(){
   try{
    const r=await fetch('/api/world-transmissions',{cache:'no-store'});
    if(!r.ok)return;
    const v=await r.json() as {serverId:string;event:Transmission|null};
    if(!mounted||v.serverId!==serverId||!v.event)return;
    const last=sessionStorage.getItem(key);
    const recent=Date.now()-new Date(v.event.occurredAt).getTime()<120000;
    if((last!==null&&last!==v.event.id)||(last===null&&recent))setVisible(v.event);
    sessionStorage.setItem(key,v.event.id);
   }catch{/* Notifications are supplemental; never block playing. */}
  }
  void check();
  const timer=window.setInterval(()=>void check(),30000);
  return()=>{mounted=false;window.clearInterval(timer);};
 },[serverId]);
 if(!visible)return null;
 return <aside role="status" aria-live="polite" className="world-transmission">
  <div className="world-transmission-header"><span>◈ IRONCLAD WORLD SYSTEM</span><button aria-label="Dismiss world announcement" onClick={()=>setVisible(null)}>×</button></div>
  <div className="world-transmission-kicker">SERVER-WIDE TRANSMISSION</div>
  <strong>{visible.title}</strong>
  <p>{visible.body}</p>
  <small>{new Date(visible.occurredAt).toLocaleString()} · <a href="/wastelands">WASTELANDS</a></small>
 </aside>;
}
