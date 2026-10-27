'use strict';
// Friendly room relay. The host simulates the same combat used by AI encounters.
let friendRoom=null,friendTimer=null,friendBusy=false,friendGeneration=0,friendSeq=0,friendReceivedAt=0,friendInputStamp=0,friendInputSeenAt=0;
const friendTaps=new Set();
function friendMessage(text){$('friendStatus').textContent=text;}
async function roomRequest(action,data={}){
 const response=await fetch('/api/friend-room',{method:'POST',credentials:'same-origin',signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/json'},body:JSON.stringify({action,code:friendRoom?.code,...data})});
 const body=await response.json();if(!response.ok){const error=Error(body.error||'Room unavailable.');error.status=response.status;throw error;}return body;
}
async function roomRead(code,lite=false){const response=await fetch('/api/friend-room?code='+encodeURIComponent(code)+(lite?'&lite=1':''),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)});const body=await response.json();if(!response.ok){const error=Error(body.error||'Room unavailable.');error.status=response.status;throw error;}return body;}
function roomButtons(){
 const r=friendRoom,active=!!r;$('friendCreate').disabled=active;$('friendJoin').disabled=active;$('friendCode').disabled=active;
 $('friendLaunch').classList.toggle('hidden',!r||r.role!=='host'||!!match?.online);
 $('friendLeave').classList.toggle('hidden',!active);$('friendRoomCode').textContent=r?r.code:'—';
 $('friendLaunch').textContent=r?.guestBuild?'START PLAYER DUEL':'START WITH AI';
 $('friendRoster').textContent=r?[r.hostBuild.name+' · LEVEL '+r.hostBuild.progression.level,r.guestBuild?r.guestBuild.name+' · LEVEL '+r.guestBuild.progression.level:'AI seat · waiting for a player'].join('  /  '):'Select your character before creating or joining a room.';
}
async function settleRoomSave(){if(!cloudReady)throw Error('Load your account save first.');await flushSave();const until=Date.now()+16000;while(saveBusy&&Date.now()<until)await new Promise(resolve=>setTimeout(resolve,40));if(saveBusy||saveDirty||!cloudReady)throw Error('Finish saving your character before joining multiplayer.');}
function rememberRoom(code){try{if(code)sessionStorage.setItem('ironclad-room',code);else sessionStorage.removeItem('ironclad-room');}catch{}}
function beginRoom(room){friendRoom=room;friendGeneration++;friendReceivedAt=Date.now();friendInputSeenAt=Date.now();friendInputStamp=0;rememberRoom(room.code);roomButtons();friendMessage(room.role==='host'?'Share this code with a player on your server. You can start against AI while they join.':'Joined. Waiting for the host to deploy.');clearTimeout(friendTimer);friendTimer=setTimeout(pollFriendRoom,100);}
async function enterRoom(action){
 $('friendCreate').disabled=$('friendJoin').disabled=true;
 try{await settleRoomSave();const code=$('friendCode').value.trim().toUpperCase();const room=await roomRequest(action,{pilot,code:action==='join'?code:undefined});beginRoom(room);}
 catch(error){friendMessage(error.message);}finally{roomButtons();}
}
function leaveFriendRoom(notify=true){
 const previous=friendRoom;friendRoom=null;friendGeneration++;clearTimeout(friendTimer);friendTaps.clear();rememberRoom(null);
 if(notify&&previous)fetch('/api/friend-room',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'leave',code:previous.code})}).catch(()=>{});
 if(match?.online){match.paused=true;match=null;bullets=[];sparks=[];floating=[];}
 $('pause').disabled=false;roomButtons();friendMessage('Room left. AI encounters are available as usual.');
}
function roomFighter(build,index){const s=stats(build);return{playerIndex:index,b:structuredClone(build),s,bp:battlePower(build).total,brain:index===1?AI.create('sentinel','veteran'):null,x:spawnX[index],y:spawnY,hp:s.hp,cool:.4,dash:0,abilityCool:0,abilityTime:0,phaseDrive:0,shield:0,energy:s.maxEnergy||100,vulnerable:0,voidMark:0,voidBonus:0,voidSlow:0,angle:index?-Math.PI/2:Math.PI/2,vx:index?-1:1,vy:0};}
function startFriendMatch(){
 if(!friendRoom)return;
 const guest=friendRoom.role==='guest',foe=friendRoom.guestBuild||npcBuild({profile:'sentinel',difficulty:'veteran'});
 match={online:true,guest,bot:false,mode:'friend',arena:guest?friendRoom.state.arena:arenaChoice(),score:[0,0],paused:false,ended:false,round:1,report:[freshReport(),freshReport()],elapsed:0,timer:180,between:0,replayFrames:[],replayClock:0,humanGuest:!!friendRoom.guestBuild,aiTakeover:false,fighters:[roomFighter(friendRoom.hostBuild,0),roomFighter(foe,1)]};
 friendSeq=friendRoom.state?.seq||0;bullets=[];sparks=[];floating=[];keys.clear();touch.forEach(s=>s.clear());selectArena(match.arena);setPage('battle');
 $('touch0').classList.remove('hidden');$('replayControls').classList.add('hidden');$('arenaControls').classList.remove('hidden');$('matchReport').classList.add('hidden');$('overlay').classList.add('hidden');$('npcTactics').classList.remove('hidden');$('pause').disabled=true;$('pause').textContent='LIVE MATCH';
 $('p1Label').textContent=guest?'YOUR ROBOT · RIGHT SIDE':'YOUR ROBOT · LEFT SIDE';
 $('modeLabel').textContent='FRIENDLY MULTIPLAYER · '+friendRoom.code;
 $('abilityHint').textContent='WASD move · F fire · G dash · Q skill · R kit · E cell · Friendly supplies are restored after the match';
 updateHud();roomButtons();
}
function adoptGuest(build){
 if(!match?.online||match.guest||match.humanGuest)return;
 const previous=match.fighters[1],replacement=roomFighter(build,1);
 replacement.x=previous.x;replacement.y=previous.y;replacement.hp=Math.max(0,replacement.s.hp*previous.hp/previous.s.hp);replacement.energy=previous.energy;
 // Swapping controllers never grants a free heal, cooldown reset or shield.
 for(const k of ['dash','abilityCool','angle','vulnerable','voidMark','voidBonus','voidSlow'])replacement[k]=previous[k];
 match.fighters[1]=replacement;match.humanGuest=true;friendInputSeenAt=Date.now();friendMessage(build.name+' joined and replaced the AI.');
}
function remoteControls(f,other,dt){
 const active=!!friendRoom?.guestBuild&&Date.now()-friendInputSeenAt<2500;
 match.aiTakeover=!active;
 $('npcTactics').textContent=active?'PLAYER CONNECTED · '+f.b.name:match.humanGuest?'CONNECTION LOST · AI CONTROLLING RIVAL':'AI RIVAL · A PLAYER CAN JOIN WITH '+friendRoom?.code;
 return active?(friendRoom.guestInput||{}):AI.decide(f.brain,f,other,bullets,{width:W,height:H,blocks,blocked:collision},dt);
}
function onlineSnapshot(){
 return{seq:++friendSeq,score:match.score,timer:match.timer,elapsed:match.elapsed,ended:match.ended,winner:match.winner??-1,humanGuest:match.humanGuest,aiTakeover:match.aiTakeover,arena:match.arena,report:match.report,
 fighters:match.fighters.map(f=>{const out={};for(const k of ['x','y','hp','energy','dash','abilityCool','abilityTime','phaseDrive','shield','angle','vulnerable','voidMark','voidBonus','voidSlow'])out[k]=f[k]||0;out.consumables=combatFor(f.b).consumables;return out;}),
 bullets:bullets.slice(-250).map(({x,y,vx,vy,color,heavy})=>({x,y,vx,vy,color,heavy:!!heavy})),floating:floating.slice(-30).map(({x,y,text,color,life})=>({x,y,text,color,life}))};
}
function receiveOnlineState(state){
 if(!state?.humanGuest||!friendRoom?.guestBuild)return;
 if(!match?.online)startFriendMatch();
 if(!match.guest||state.seq<=(match.remoteSeq??-1))return;
 match.remoteSeq=state.seq;match.score=state.score;match.timer=state.timer;match.elapsed=state.elapsed;match.report=state.report;match.aiTakeover=state.aiTakeover;
 state.fighters.forEach((data,i)=>{const f=match.fighters[i],from={x:f.x,y:f.y},c=combatFor(f.b);Object.assign(f,data);f.b.combat={...c,consumables:data.consumables};f.remoteFrom=from;f.remoteTo={x:data.x,y:data.y};});
 match.remoteClock=0;bullets=state.bullets;floating=state.floating;sparks=[];match.connectionLost=false;clearOverlay();
 $('npcTactics').textContent=state.aiTakeover?'RECONNECTING CONTROLS · AI IS COVERING YOUR ROBOT':'CONNECTED · YOUR ROBOT IS ON THE RIGHT';
 updateHud();if(state.ended&&!match.ended)finishOnlineMatch(state.winner);
}
function updateRemoteFrame(dt){
 if(!match?.guest)return;match.remoteClock=Math.min(.3,(match.remoteClock||0)+dt);const blend=Math.min(1,match.remoteClock/.25);
 for(const f of match.fighters)if(f.remoteTo){f.x=f.remoteFrom.x+(f.remoteTo.x-f.remoteFrom.x)*blend;f.y=f.remoteFrom.y+(f.remoteTo.y-f.remoteFrom.y)*blend;}
 if(match.remoteClock<.3)for(const b of bullets){b.x+=b.vx*dt;b.y+=b.vy*dt;}
 if(!match.ended&&Date.now()-friendReceivedAt>8000&&!match.connectionLost){match.connectionLost=true;$('overlay').innerHTML='<div><h2>CONNECTION INTERRUPTED</h2><p>Waiting for the host to reconnect. You can return to the garage.</p></div>';$('overlay').classList.remove('hidden');}
}
function finishOnlineMatch(winner){
 match.winner=winner;match.ended=true;match.paused=false;updateHud();showMatchReport();
 const own=match.guest?1:0;$('score').textContent=winner<0?'DRAW':winner===own?'VICTORY':'DEFEAT';
 $('overlay').innerHTML='<div><div class="eyebrow">FRIENDLY DUEL COMPLETE</div><h2>'+GearUI.escape(winner<0?'DRAW':match.fighters[winner].b.name+' WINS')+'</h2><p>Practice supplies restored. Return to the garage to create another room.</p><button class="primary" id="friendReturn">BACK TO GARAGE</button></div>';
 $('overlay').classList.remove('hidden');$('friendReturn').onclick=()=>setPage('garage');friendMessage('Match complete. Create another room for a rematch.');
}
async function pollFriendRoom(){
 if(!friendRoom)return;if(friendBusy){friendTimer=setTimeout(pollFriendRoom,100);return;}friendBusy=true;const generation=friendGeneration,room=friendRoom;
 try{
  const data=await roomRead(room.code,true);if(generation!==friendGeneration)return;friendReceivedAt=Date.now();
  if(data.status==='closed'){friendMessage('The host closed this room.');if(match?.online){match.paused=true;$('overlay').innerHTML='<div><h2>ROOM CLOSED</h2><p>The host left. Return to the garage to play again.</p></div>';$('overlay').classList.remove('hidden');}clearTimeout(friendTimer);rememberRoom(null);room.status='closed';return;}
  if(data.guestJoined&&!room.guestBuild){const full=await roomRead(room.code);if(generation!==friendGeneration)return;Object.assign(room,full);adoptGuest(room.guestBuild);roomButtons();}
  room.status=data.status;room.state=data.state||room.state;
  if(room.role==='host'){
   room.guestInput=data.guestInput||{};if(room.guestInput.at&&room.guestInput.at!==friendInputStamp){friendInputStamp=room.guestInput.at;friendInputSeenAt=Date.now();}
   if(room.guestInput.at===0)friendInputSeenAt=0;
   if(match?.online&&!match.guest&&data.status!=='finished')await roomRequest('state',{code:room.code,state:onlineSnapshot()});
  }else{
   if(data.state)receiveOnlineState(data.state);
   if(data.status!=='finished'){
    const input={};for(const [action,key] of Object.entries(control))input[action]=page==='battle'&&(keys.has(key)||touch[0].has(action)||friendTaps.has(action));
    await roomRequest('input',{code:room.code,input});friendTaps.clear();
   }
  }
 }catch(error){if(generation===friendGeneration){friendMessage(error.message+' Reconnecting…');if(error.status===404||error.status===401||error.status===403){room.status='closed';if(match?.online){match.paused=true;$('npcTactics').textContent='ROOM UNAVAILABLE · RETURN TO GARAGE';}}}}
 finally{friendBusy=false;if(friendRoom&&generation===friendGeneration&&!['closed','finished'].includes(friendRoom.status))friendTimer=setTimeout(pollFriendRoom,250);}
}
function addMultiplayerCard(){
 const grid=$('arenaModes')?.querySelector('.mode-grid');if(!grid?.insertAdjacentHTML)return;
 grid.insertAdjacentHTML('afterbegin','<div class="multiplayer-card"><span class="mode-badge">REAL PLAYERS + AI</span><h3>FRIENDLY MULTIPLAYER</h3><p>Create a room on your current server. Start against AI, then let a real player take its place.</p><div class="room-code-display"><span>ROOM CODE</span><strong id="friendRoomCode">—</strong></div><p id="friendRoster"></p><div class="room-actions"><button class="primary" id="friendCreate">CREATE ROOM</button><button class="outline hidden" id="friendLaunch">START WITH AI</button><button class="outline hidden" id="friendLeave">LEAVE ROOM</button></div><label for="friendCode">Join a player on your server</label><div class="room-join"><input id="friendCode" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="8-character code"><button class="outline" id="friendJoin">JOIN</button></div><p id="friendStatus" role="status" aria-live="polite">Unranked 1v1 · AI fills the open seat and covers guest disconnects.</p><small>Uses your saved equipment, stats and skills. Supplies reset after friendly duels; no ranked rewards. The host must keep this tab open.</small></div>');
 $('friendCreate').onclick=()=>enterRoom('create');$('friendJoin').onclick=()=>enterRoom('join');$('friendLaunch').onclick=startFriendMatch;$('friendLeave').onclick=()=>leaveFriendRoom();$('friendCode').onkeydown=e=>{if(e.key==='Enter')enterRoom('join');};roomButtons();
 window.addEventListener('keydown',e=>{if(page!=='battle'||!match?.guest||e.repeat)return;for(const [action,key] of Object.entries(control))if(e.key.toLowerCase()===key)friendTaps.add(action);});
 $('touch0').addEventListener('pointerdown',e=>{const button=e.target.closest('[data-action]');if(match?.guest&&button)friendTaps.add(button.dataset.action);});
 window.addEventListener('blur',()=>friendTaps.clear());
 // A guest can resume the same reserved seat after a reload. Hosts close on exit.
 window.addEventListener('pagehide',()=>{if(friendRoom)fetch('/api/friend-room',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'leave',code:friendRoom.code})}).catch(()=>{});});
 try{const code=sessionStorage.getItem('ironclad-room');if(code){$('friendCode').value=code;friendMessage('Your previous code is filled in. Join to reconnect, or create a new room.');}}catch{}
}
addMultiplayerCard();
