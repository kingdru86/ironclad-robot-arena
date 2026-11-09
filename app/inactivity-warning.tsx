'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { meaningfulActivity } from '../public/session-activity';

export default function InactivityWarning() {
  const pathname=usePathname();
  const protectedPage=!['/','/actives','/forgot-password','/hall-of-fame','/hall-of-fame/discoveries','/login','/signup'].includes(pathname)&&!pathname.startsWith('/robots/');
  const [remaining,setRemaining]=useState<number|null>(null);
  const [error,setError]=useState('');
  const [resume,setResume]=useState<(()=>void)|null>(null);
  useEffect(()=>{
    if(!protectedPage)return;
    let deadline=Infinity,stopped=false,busy=false,lastSent=0;
    const documents=new Set<Document>();
    const expired=()=>{
      if(stopped)return;stopped=true;
      document.querySelectorAll('iframe.garage-frame').forEach(frame=>(frame as HTMLIFrameElement).contentWindow?.postMessage({type:'ironclad:session-expired'},location.origin));
      window.location.replace('/login');
    };
    const synchronize=async(activity=false)=>{
      if(stopped||busy)return;busy=true;
      try{
        const response=await fetch('/api/session',{method:activity?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});
        if(response.status===401){expired();return;}
        if(!response.ok)throw Error('Session unavailable');
        const data=await response.json() as {expiresAt:number;serverNow:number};if(stopped)return;
        if(!Number.isFinite(data.expiresAt)||!Number.isFinite(data.serverNow))throw Error('Invalid session response');
        deadline=Date.now()+Math.max(0,data.expiresAt-data.serverNow);setError('');
        if(activity){lastSent=Date.now();try{localStorage.setItem('ironclad:session-update',String(lastSent));}catch{}}
        tick();
      }catch{if(!stopped)setError('Connection lost. Session renewal has not been confirmed.');}
      finally{busy=false;}
    };
    const tick=()=>{
      if(stopped)return;
      const seconds=Math.ceil((deadline-Date.now())/1000);
      // A different tab may have renewed the session; the server decides expiry.
      if(seconds<=0){void synchronize();return;}
      setRemaining(seconds<=120?seconds:null);
    };
    const active=()=>{if(Date.now()-lastSent>=10000)void synchronize(true);};
    const input=(event:Event)=>{if(meaningfulActivity(event))active();};
    const attach=(doc:Document)=>{
      if(documents.has(doc))return;documents.add(doc);
      doc.addEventListener('pointerdown',input,true);doc.addEventListener('keydown',input,true);
    };
    const attachFrames=()=>document.querySelectorAll('iframe.garage-frame').forEach(frame=>{try{const doc=(frame as HTMLIFrameElement).contentDocument;if(doc)attach(doc);}catch{}});
    const visible=()=>{if(document.visibilityState==='visible')void synchronize();};
    const storage=(event:StorageEvent)=>{if(event.key==='ironclad:session-update')void synchronize();};
    attach(document);attachFrames();void synchronize();setResume(()=>()=>void synchronize(true));
    const timer=setInterval(()=>{tick();attachFrames();},1000),poll=setInterval(()=>void synchronize(),45000);
    document.addEventListener('visibilitychange',visible);window.addEventListener('storage',storage);
    return()=>{stopped=true;clearInterval(timer);clearInterval(poll);document.removeEventListener('visibilitychange',visible);window.removeEventListener('storage',storage);documents.forEach(doc=>{doc.removeEventListener('pointerdown',input,true);doc.removeEventListener('keydown',input,true);});};
  },[protectedPage]);
  if(!protectedPage||(remaining===null&&!error))return null;
  return <aside role="status" aria-live="polite" style={{position:'fixed',bottom:16,right:16,zIndex:10000,maxWidth:360,padding:20,background:'#24201b',border:'1px solid #ff6b2d',borderRadius:12,color:'#fff'}}><strong>Still playing?</strong><p>{error||`Your session expires in ${remaining} seconds due to inactivity.`}</p><button type="button" onClick={()=>resume?.()} className="portal-primary">STAY LOGGED IN</button></aside>;
}
