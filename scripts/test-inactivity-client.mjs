import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import { meaningfulActivity } from '../public/session-activity.js';

const source=ts.transpileModule(await readFile('app/inactivity-warning.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const settle=async()=>{await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));};
function mount(){
  let now=1000000,last=now,revoked=false,effect,redirected=null,stateIndex=0;
  const states=[],timers=new Map(),requests=[],messages=[];
  const surface=()=>({listeners:new Map(),addEventListener(type,handler){this.listeners.set(type,handler);},removeEventListener(type){this.listeners.delete(type);}});
  const frameDoc=surface(),doc=surface(),win=surface();
  doc.visibilityState='visible';doc.querySelectorAll=()=>[{contentDocument:frameDoc,contentWindow:{postMessage(message){messages.push(message);}}}];
  win.location={replace(path){redirected=path;}};
  const context={exports:{},require(name){if(name==='react')return{useEffect(fn){effect=fn;},useState(initial){const i=stateIndex++;states[i]=initial;return[initial,value=>{states[i]=typeof value==='function'?value(states[i]):value;}];}};if(name==='next/navigation')return{usePathname:()=>'/garage'};if(name.includes('session-activity'))return{meaningfulActivity};return{jsx:()=>null,jsxs:()=>null};},document:doc,window:win,location:{origin:'https://arena.test'},Date:{now:()=>now},AbortSignal,localStorage:{setItem(){}},setInterval(fn,delay){timers.set(delay,fn);return delay;},clearInterval(id){timers.delete(id);},fetch:async(url,options)=>{requests.push(options.method);if(revoked||now-last>=1200000)return{status:401};if(options.method==='POST')last=now;return{status:200,ok:true,json:async()=>({serverNow:now,expiresAt:last+1200000})};}};
  vm.runInNewContext(source,context);context.exports.default();const cleanup=effect();
  return{states,requests,messages,doc,frameDoc,win,timers,cleanup,setNow(value){now=value;},renewElsewhere(){last=now;},revoke(){revoked=true;},get redirected(){return redirected;}};
}
const a=mount();await settle();assert.deepEqual(a.requests,['GET']);
a.setNow(2080000);a.timers.get(1000)();assert.equal(a.states[0],120);
a.frameDoc.listeners.get('pointerdown')({type:'pointerdown',isTrusted:false});await settle();assert.deepEqual(a.requests,['GET']);
a.frameDoc.listeners.get('keydown')({type:'keydown',key:'w',isTrusted:true});await settle();assert.equal(a.requests.at(-1),'POST');assert.equal(a.states[0],null);
a.setNow(3200000);a.renewElsewhere();a.win.listeners.get('storage')({key:'ironclad:session-update'});await settle();assert.equal(a.requests.at(-1),'GET');assert.equal(a.redirected,null);
a.revoke();a.doc.listeners.get('visibilitychange')();await settle();assert.equal(a.redirected,'/session/begin');assert.equal(a.messages[0].type,'ironclad:session-expired');
a.cleanup();assert.equal(a.doc.listeners.size,0);assert.equal(a.frameDoc.listeners.size,0);assert.equal(a.timers.size,0);
const b=mount();await settle();b.setNow(2200000);b.timers.get(1000)();await settle();assert.equal(b.redirected,'/session/begin');b.cleanup();
console.log('PASS: mounted warning at 18 minutes, trusted iframe input, passive polling, cross-tab renewal, resume-time revocation, 20-minute expiry, match-stop signal and listener cleanup.');
