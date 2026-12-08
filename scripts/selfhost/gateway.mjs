import http from 'node:http';
import net from 'node:net';
import {timingSafeEqual} from 'node:crypto';

const forbidden=new Set([
 'oai-authenticated-user-id','oai-authenticated-user-email','oai-authenticated-user-full-name',
 'oai-authenticated-user-full-name-encoding','cf-connecting-ip','x-forwarded-for',
 'x-forwarded-host','x-forwarded-proto','x-real-ip','x-ironclad-proxy-secret','connection','transfer-encoding',
]);
export function createSelfHostGateway({origin,upstream='http://127.0.0.1:3000',database,proxySecret}={}){
 if(!origin||!proxySecret||proxySecret.length<32)throw Error('Public origin and a 32-character proxy secret are required.');
 const publicUrl=new URL(origin),target=new URL(upstream);
 if(publicUrl.pathname!=='/'||publicUrl.search||publicUrl.hash)throw Error('Public origin must not include a path.');
 return http.createServer(async(request,response)=>{
  const supplied=request.headers['x-ironclad-proxy-secret'];
  const correct=Buffer.from(proxySecret),received=Buffer.from(typeof supplied==='string'?supplied:'');
  if(received.length!==correct.length||!timingSafeEqual(received,correct)){
   response.writeHead(403,{'Cache-Control':'no-store'});response.end();return;
  }
  if(request.headers.host!==publicUrl.host){response.writeHead(421);response.end();return;}
  if(!request.url?.startsWith('/')||request.url.startsWith('//')){response.writeHead(400);response.end();return;}
  const path=new URL(request.url,publicUrl).pathname;
  if(['/signin-with-chatgpt','/signout-with-chatgpt','/callback','/session/complete'].includes(path)){
   response.writeHead(404,{'Cache-Control':'no-store'});response.end();return;
  }
  if(path==='/session/begin'){
   response.writeHead(303,{Location:'/login','Cache-Control':'no-store'});response.end();return;
  }
  if(path==='/health'){
   try{await database.prepare('SELECT 1 AS ok').first();response.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store'});response.end('ok');}
   catch{response.writeHead(503,{'Cache-Control':'no-store'});response.end();}
   return;
  }
  const headers=Object.fromEntries(Object.entries(request.headers).filter(([key])=>!forbidden.has(key)));
  const realIp=request.headers['x-real-ip'];
  const candidate=typeof realIp==='string'&&net.isIP(realIp)?realIp:request.socket.remoteAddress?.replace(/^::ffff:/,'');
  if(candidate&&net.isIP(candidate))headers['cf-connecting-ip']=candidate;
  headers.host=publicUrl.host;
  headers['x-forwarded-host']=publicUrl.host;
  headers['x-forwarded-proto']=publicUrl.protocol.slice(0,-1);
  const proxy=http.request(new URL(request.url,target),{method:request.method,headers},upstreamResponse=>{
   response.writeHead(upstreamResponse.statusCode||502,upstreamResponse.headers);
   upstreamResponse.pipe(response);
  });
  proxy.on('error',()=>{if(!response.headersSent)response.writeHead(502,{'Cache-Control':'no-store'});response.end();});
  request.pipe(proxy);
 });
}
