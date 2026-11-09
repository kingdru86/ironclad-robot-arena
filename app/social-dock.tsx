'use client';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import './social-dock.css';
type Panel='messages'|'chat'|'friends'|'alerts';
type Channel='global'|'server';
type Message={id:string;channel:string;serverId?:string|null;body:string;createdAt:string;from:string;to?:string|null;mine:boolean};
type ChatResponse={messages:Message[];channel:string;callsign:string;serverId:string|null;unreadMessages:number;error?:string};
type Friend={callsign:string;status:string;direction:string;online:boolean;updatedAt:string};
type Alert={id:string;title:string;body:string;occurredAt:string};
const friendlyTime=(input:string)=>{const date=new Date(input);return Number.isNaN(date.getTime())?'Recent':date.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});};
const friendlyChannel=(channel:Channel)=>channel==='global'?'Global Network':'Server Network';
async function readJson(response:Response){
 const value=await response.json() as {error?:string;[key:string]:unknown};
 if(!response.ok)throw Error(value.error||'Social network temporarily unavailable.');
 return value;
}
export default function SocialDock(){
 const [authenticated,setAuthenticated]=useState(false),[active,setActive]=useState<Panel|null>(null);
 const [channel,setChannel]=useState<Channel>('global'),[messages,setMessages]=useState<Message[]>([]);
 const [dmMessages,setDmMessages]=useState<Message[]>([]),[recipient,setRecipient]=useState('');
 const [friendList,setFriendList]=useState<Friend[]>([]);
 const [callsign,setCallsign]=useState(''),[serverId,setServerId]=useState<string|null>(null);
 const [unread,setUnread]=useState(0),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [friendTarget,setFriendTarget]=useState(''),[alerts,setAlerts]=useState<Alert[]>([]);
 const [showChatView,setShowChatView]=useState<'room'|'private'>('room');
 const [minimized,setMinimized]=useState(false);
 const listRef=useRef<HTMLDivElement|null>(null);
 const fetchChannel=useCallback(async(ch:Channel)=>{
  const data=await readJson(await fetch('/api/social?channel='+ch,{cache:'no-store',credentials:'same-origin'})) as ChatResponse;
  setMessages(data.messages);setUnread(data.unreadMessages);setCallsign(data.callsign);setServerId(data.serverId);
  return data;
 },[]);
 const fetchDM=useCallback(async()=>{
  const data=await readJson(await fetch('/api/social?channel=dm',{cache:'no-store',credentials:'same-origin'})) as ChatResponse;
  setDmMessages(data.messages);setUnread(data.unreadMessages);setCallsign(data.callsign);return data;
 },[]);
 const fetchFriends=useCallback(async()=>{
  const data=await readJson(await fetch('/api/social/friends',{cache:'no-store',credentials:'same-origin'})) as {friends:Friend[]};
  setFriendList(data.friends||[]);
 },[]);
 const fetchAlerts=useCallback(async()=>{
  try{
   const res=await fetch('/api/world-transmissions',{cache:'no-store',credentials:'same-origin'});
   if(!res.ok)return;
   const data=await res.json() as {event:Alert|null};
   setAlerts(data.event?[data.event]:[]);
  }catch{ /* The feed is optional and should not block social messaging. */ }
 },[]);
 useEffect(()=>{
  let mounted=true;
  async function check(){
   try{
    const response=await fetch('/api/social?channel=global',{cache:'no-store',credentials:'same-origin'});
    if(!response.ok){if(mounted)setAuthenticated(false);return;}
    const data=await response.json() as ChatResponse;
    if(mounted){setAuthenticated(true);setCallsign(data.callsign);setServerId(data.serverId);setUnread(data.unreadMessages);}
   }catch{if(mounted)setAuthenticated(false);}
  }
  void check();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void check();},30000);
  return()=>{mounted=false;window.clearInterval(timer);};
 },[]);
 useEffect(()=>{
  if(!authenticated)return;
  const update=()=>{
   if(document.visibilityState==='hidden')return;
   if(active==='chat'){
    if(showChatView==='private')void fetchDM().catch(()=>{});
    else void fetchChannel(channel).catch(()=>{});
   }else if(active==='messages')void fetchDM().catch(()=>{});
   else if(active==='friends')void fetchFriends().catch(()=>{});
   else if(active==='alerts')void fetchAlerts();
  };
  update();
  const timer=window.setInterval(update,12000);
  return()=>window.clearInterval(timer);
 },[authenticated,active,channel,showChatView,fetchChannel,fetchDM,fetchFriends,fetchAlerts]);
 useEffect(()=>{if(listRef.current)listRef.current.scrollTop=listRef.current.scrollHeight;},[messages,dmMessages,active,showChatView,recipient]);
 async function post(url:string,payload:object){
  setBusy(true);setError('');setNotice('');
  try{return await readJson(await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(payload)}));}
  catch(e){const msg=e instanceof Error?e.message:'Request failed.';setError(msg);return null;}
  finally{setBusy(false);}
 }
 async function sendMessage(event:FormEvent<HTMLFormElement>,asDM=false){
  event.preventDefault();if(!draft.trim()||busy)return;
  const dest=recipient.trim();
  if(asDM&&!dest){setError('Enter the recipient’s pilot callsign.');return;}
  const data=await post('/api/social',{action:'send',channel:asDM?'dm':channel,body:draft.trim(),...(asDM?{recipientCallsign:dest}:{})});
  if(!data)return;
  setDraft('');
  if(asDM)await fetchDM().catch(()=>{});else await fetchChannel(channel).catch(()=>{});
 }
 async function markRead(){
  setActive('messages');setError('');setNotice('');
  await fetch('/api/social',{method:'PATCH',headers:{'Content-Type':'application/json'},credentials:'same-origin',
   body:JSON.stringify({action:'read',channel:'dm'})}).catch(()=>{});
  setUnread(0);await fetchDM().catch(()=>{});
 }
 async function friendAction(action:string,target:string){
  if(!target||busy)return;
  const result=await post('/api/social/friends',{action,callsign:target.trim()});
  if(result){setFriendTarget('');setNotice(String(result.message||'Friend list updated.'));await fetchFriends().catch(()=>{});}
 }
 const toggle=(panel:Panel)=>{
  setMinimized(false);setError('');setNotice('');
  if(active===panel){setActive(null);return;}
  if(panel==='messages')void markRead();
  else {setActive(panel);if(panel==='chat')setShowChatView('room');}
 };
 if(!authenticated)return null;
 const pendingFriends=friendList.filter(x=>x.status==='pending'&&x.direction==='incoming').length;
 const displayMessages=showChatView==='private'?dmMessages:messages;
 const filteredDM=recipient?dmMessages.filter(m=>m.from.toLowerCase()===recipient.toLowerCase()||m.to?.toLowerCase()===recipient.toLowerCase()):dmMessages;
 return <div className="social-dock" role="complementary" aria-label="Ironclad social network">
  {active&&!minimized&&<section className="social-window" aria-label={active+' panel'}>
   <header className="social-window-heading">
    <div><span className="social-window-icon">{active==='chat'?'◉':active==='messages'?'✉':active==='friends'?'♙':'◈'}</span>
     <strong>{active==='chat'?'CHATROOM':active==='messages'?'MESSAGES':active==='friends'?'FRIENDS':'NETWORK ALERTS'}</strong>
     {active==='chat'&&<select aria-label="Chat scope" value={showChatView==='private'?'private':channel} onChange={e=>{
      const next=e.target.value;
      if(next==='private')setShowChatView('private');else{setShowChatView('room');setChannel(next as Channel);}
      setDraft('');setError('');
     }}><option value="global">Global</option><option value="server" disabled={!serverId}>Server</option><option value="private">Private</option></select>}</div>
    <div className="social-window-actions"><button type="button" onClick={()=>setMinimized(true)} aria-label="Minimize panel">−</button><button type="button" onClick={()=>setActive(null)} aria-label="Close panel">×</button></div>
   </header>
   {error&&<p className="social-error" role="alert">{error}</p>}
   {notice&&<p className="social-notice" role="status">{notice}</p>}
   {active==='chat'&&<>
    <div className="social-room-meta"><span className="social-online-dot"/> {showChatView==='private'?'Private Messages':friendlyChannel(channel)} {channel==='server'&&showChatView==='room'&&serverId?' · '+serverId.toUpperCase():''}</div>
    {showChatView==='private'&&<label className="social-target-label">To pilot<input maxLength={18} value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="Pilot callsign" autoComplete="off"/></label>}
    <div className="social-messages" ref={listRef} role="log" aria-live="polite">{(showChatView==='private'?filteredDM:displayMessages).length?
     (showChatView==='private'?filteredDM:displayMessages).map(m=><div className={'social-message '+(m.mine?'is-mine':'')} key={m.id}>
      <time>{friendlyTime(m.createdAt)}</time><strong>{m.from}</strong>{showChatView==='private'&&m.mine&&m.to?<small> to {m.to}</small>:null}<p>{m.body}</p></div>):
     <p className="social-empty">No messages here yet. Start the conversation.</p>}</div>
    <form className="social-compose" onSubmit={e=>void sendMessage(e,showChatView==='private')}>
     <input aria-label="Type chat message" required maxLength={400} placeholder={showChatView==='private'?'Write a private message…':'Message '+friendlyChannel(channel)+'…'} value={draft} onChange={e=>setDraft(e.target.value)}/><button type="submit" disabled={busy||!draft.trim()} aria-label="Send message">➤</button>
    </form>
   </>}
   {active==='messages'&&<>
    <label className="social-target-label">Private message recipient<input value={recipient} maxLength={18} onChange={e=>setRecipient(e.target.value)} placeholder="Enter pilot callsign"/></label>
    <div className="social-messages" ref={listRef} role="log" aria-live="polite">{filteredDM.length?filteredDM.map(m=><div key={m.id} className={'social-message '+(m.mine?'is-mine':'')}><time>{friendlyTime(m.createdAt)}</time><strong>{m.from}</strong>{m.mine&&m.to?<small> to {m.to}</small>:null}<p>{m.body}</p></div>):<p className="social-empty">No private messages yet. Enter a pilot callsign to start a conversation.</p>}</div>
    <form className="social-compose" onSubmit={e=>void sendMessage(e,true)}>
     <input aria-label="Write private message" required maxLength={400} value={draft} placeholder="Write a message…" onChange={e=>setDraft(e.target.value)}/><button type="submit" disabled={busy||!recipient.trim()||!draft.trim()}>➤</button>
    </form>
   </>}
   {active==='friends'&&<>
    <form className="social-add-friend" onSubmit={e=>{e.preventDefault();void friendAction('request',friendTarget);}}>
     <label htmlFor="social-friend-callsign">Invite a pilot</label><div><input id="social-friend-callsign" placeholder="Pilot callsign" maxLength={18} value={friendTarget} onChange={e=>setFriendTarget(e.target.value)}/><button disabled={busy||friendTarget.trim().length<3} type="submit">ADD</button></div>
    </form>
    <div className="social-friend-list">{friendList.length?friendList.map(f=><div key={f.callsign} className="social-friend">
     <span className={f.online?'social-online-dot':'social-offline-dot'}/><div><strong>{f.callsign}</strong><small>{f.status==='accepted'?(f.online?'Online':'Offline'):f.direction==='incoming'?'Friend request received':'Request sent'}</small></div>
     <div>{f.status==='pending'&&f.direction==='incoming'&&<button onClick={()=>void friendAction('accept',f.callsign)} disabled={busy}>Accept</button>}
      {f.status==='pending'&&f.direction==='incoming'&&<button onClick={()=>void friendAction('decline',f.callsign)} disabled={busy}>Decline</button>}
      {f.status==='accepted'&&<button onClick={()=>{setRecipient(f.callsign);void markRead();}}>Message</button>}
      {(f.status==='accepted'||f.direction==='outgoing')&&<button onClick={()=>void friendAction('remove',f.callsign)} disabled={busy} aria-label={'Remove '+f.callsign}>×</button>}
     </div></div>):<p className="social-empty">No friends yet. Send your first pilot invitation.</p>}</div>
   </>}
   {active==='alerts'&&<div className="social-alerts">{alerts.length?alerts.map(a=><article key={a.id}><span>◈ WORLD TRANSMISSION</span><strong>{a.title}</strong><p>{a.body}</p><time>{friendlyTime(a.occurredAt)}</time></article>):<p className="social-empty">No recent World System transmissions.</p>}<p className="social-empty">Additional guild, market, and boss alerts will appear as those systems are completed.</p></div>}
  </section>}
  <nav className="social-dock-bar" aria-label="Social dock tools">
   <span className="social-dock-label"><span className="social-online-dot"/> IRONCLAD NETWORK</span>
   {([{id:'messages',symbol:'✉',text:'Messages',count:unread},{id:'chat',symbol:'◉',text:'Chatroom',count:0},{id:'friends',symbol:'♙',text:'Friends',count:pendingFriends},{id:'alerts',symbol:'♢',text:'Alerts',count:0}] as const).map(item=>
    <button type="button" key={item.id} onClick={()=>toggle(item.id)} aria-expanded={active===item.id&&!minimized} className={active===item.id&&!minimized?'is-active':''}><span className="social-dock-icon">{item.symbol}</span><span className="social-dock-text">{item.text}</span>{item.count>0&&<span className="social-dock-badge">{Math.min(item.count,99)}</span>}</button>)}
   <span className="social-dock-status"><span className="social-online-dot"/> {callsign||'Connected'}</span>
  </nav>
 </div>;
}
