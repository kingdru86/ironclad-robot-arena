import {spawn} from 'node:child_process';
import {createMySqlAdapter} from '../../lib/selfhost/mysql-adapter.mjs';
import {createSelfHostGateway} from './gateway.mjs';

if(process.env.IRONCLAD_SELF_HOSTED!=='1')throw Error('Self-hosted mode must be explicitly enabled.');
if(!process.env.IRONCLAD_PUBLIC_ORIGIN)throw Error('IRONCLAD_PUBLIC_ORIGIN is required.');
if(!process.env.ACCOUNT_IP_SALT||process.env.ACCOUNT_IP_SALT.length<32)throw Error('ACCOUNT_IP_SALT must contain at least 32 characters.');
if(!process.env.IRONCLAD_PROXY_SECRET||process.env.IRONCLAD_PROXY_SECRET.length<32)throw Error('IRONCLAD_PROXY_SECRET must contain at least 32 characters.');
if(['ACCOUNT_IP_SALT','IRONCLAD_PROXY_SECRET','MYSQL_PASSWORD'].some(key=>process.env[key]?.startsWith('replace-with-')))throw Error('Replace all example credentials before starting the game.');
const publicUrl=new URL(process.env.IRONCLAD_PUBLIC_ORIGIN);
if(publicUrl.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(publicUrl.hostname))throw Error('A public self-hosted origin must use HTTPS.');
if(process.env.IRONCLAD_LOCAL_DEMO)throw Error('The local demo gateway cannot be enabled in self-hosted mode.');
const database=createMySqlAdapter();
await database.prepare('SELECT 1 AS ok').first();
const [[migration]]=await database.pool.query("SELECT COUNT(*) AS n FROM ironclad_schema_migrations WHERE name='0001_baseline.sql' AND status='applied'");
if(migration.n!==1)throw Error('MySQL baseline has not been applied. Run the migration command first.');
const worker=spawn(process.execPath,['--import','./scripts/selfhost/node-loader.mjs','dist/standalone/server.js'],{
 stdio:'inherit',env:{...process.env,PORT:'3000',HOST:'127.0.0.1',NODE_ENV:'production'},
});
const gateway=createSelfHostGateway({origin:process.env.IRONCLAD_PUBLIC_ORIGIN,database,proxySecret:process.env.IRONCLAD_PROXY_SECRET});
gateway.listen(8080,'0.0.0.0',()=>console.log('Ironclad self-hosted gateway listening on port 8080.'));
let ticking=false;
async function tick(){
 if(ticking)return;
 ticking=true;
 try{
  const {default:handler}=await import('../../dist/standalone/dist/server/index.js');
  const pending=[];
  handler.scheduled({scheduledTime:Date.now()},{DB:database},{waitUntil(promise){pending.push(promise);}});
  await Promise.all(pending);
 }catch(error){console.error('Agency AI schedule failed:',error);}
 finally{ticking=false;}
}
const timer=setInterval(()=>void tick(),5*60_000);
timer.unref();
void tick();
worker.on('exit',(code,signal)=>{console.error('Game server exited',code,signal);gateway.close();void database.close();process.exit(code||1);});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{clearInterval(timer);gateway.close();worker.kill(signal);});
