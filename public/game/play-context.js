 'use strict';
(() => {
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='ironclad:session-expired')return;
  cloudReady=false;clearTimeout(saveTimer);if(match)match.paused=true;document.body.inert=true;
 });
 const serverId=new URLSearchParams(location.search).get('server');if(!serverId)return;
 const routes={'arena-hub':'arena',help:'field-manual',battle:'arena'};
 let timer,busy=false,saved='',pending=null;
 const notice=document.createElement('p');notice.id='contextNotice';notice.hidden=true;notice.setAttribute('role','status');notice.style.cssText='padding:12px 24px;margin:0;background:#38251b;color:#ffcc99';$('cloudBar').after(notice);
 function snapshot(){return {serverId,pilot,destination:routes[page]||page};}
 async function flush(){
  if(busy||!pending||!cloudReady)return;
  const next=pending,key=JSON.stringify(next);pending=null;if(key===saved)return;busy=true;
  try{const r=await fetch('/api/play-context',{method:'POST',headers:{'Content-Type':'application/json'},body:key,keepalive:true});if(!r.ok)throw new Error();saved=key;notice.hidden=true;}
  catch{notice.textContent='Your return location could not be saved. Game progress uses its separate save status. Change destination or reload to retry.';notice.hidden=false;}
  finally{busy=false;if(pending)void flush();}
 }
 function schedule(){if(!cloudReady)return;pending=snapshot();clearTimeout(timer);timer=setTimeout(flush,250);}
 const render=renderEquipment;renderEquipment=function(){render();schedule();};
 const navigate=setPage;setPage=function(next){navigate(next);schedule();};
 window.addEventListener('pagehide',()=>{clearTimeout(timer);if(cloudReady){pending=snapshot();void flush();}});
 schedule();
})();
