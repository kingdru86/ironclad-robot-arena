import {spawn} from 'node:child_process';
import net from 'node:net';
import {createMySqlAdapter} from '../../lib/selfhost/mysql-adapter.mjs';
import {createSelfHostGateway} from './gateway.mjs';
import {runAgencyTick} from './agency-tick-core.mjs';

if(process.env.IRONCLAD_SELF_HOSTED!=='1')throw Error('Self-hosted mode must be explicitly enabled.');
if(!process.env.IRONCLAD_PUBLIC_ORIGIN)throw Error('IRONCLAD_PUBLIC_ORIGIN is required.');
if(!process.env.ACCOUNT_IP_SALT||process.env.ACCOUNT_IP_SALT.length<32)throw Error('ACCOUNT_IP_SALT must contain at least 32 characters.');
if(!process.env.IRONCLAD_PROXY_SECRET||process.env.IRONCLAD_PROXY_SECRET.length<32)throw Error('IRONCLAD_PROXY_SECRET must contain at least 32 characters.');
if(['ACCOUNT_IP_SALT','IRONCLAD_PROXY_SECRET','MYSQL_PASSWORD'].some(key=>process.env[key]?.startsWith('replace-with-')))throw Error('Replace all example credentials before starting the game.');
const publicUrl=new URL(process.env.IRONCLAD_PUBLIC_ORIGIN);
const localHost=['localhost','127.0.0.1'].includes(publicUrl.hostname);
const lanHost=process.env.IRONCLAD_LAN_HTTP==='1'&&net.isIP(publicUrl.hostname)===4&&publicUrl.hostname.startsWith('10.0.20.');
if(publicUrl.protocol!=='https:'&&!(publicUrl.protocol==='http:'&&(localHost||lanHost)))throw Error('Use HTTPS, or explicitly enable HTTP for the 10.0.20.0/24 LAN test network.');
if(process.env.IRONCLAD_LOCAL_DEMO)throw Error('The local demo gateway cannot be enabled in self-hosted mode.');
const agencyScheduler=process.env.IRONCLAD_AI_SCHEDULER||'internal';
if(!['internal','cron'].includes(agencyScheduler))throw Error('IRONCLAD_AI_SCHEDULER must be internal or cron.');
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
 try{await runAgencyTick(database);}catch(error){console.error('Agency AI schedule failed:',error);}
 finally{ticking=false;}
}
const timer=agencyScheduler==='internal'?setInterval(()=>void tick(),5*60_000):null;
timer?.unref();
if(agencyScheduler==='internal')void tick();
worker.on('exit',(code,signal)=>{console.error('Game server exited',code,signal);gateway.close();void database.close();process.exit(code||1);});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{if(timer)clearInterval(timer);gateway.close();worker.kill(signal);});
