import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';

const directory=await mkdtemp(path.join(os.tmpdir(),'ironclad-agency-route-'));
try {
  globalThis.__ironcladTestEnv={DB:{}};
  globalThis.__ironcladAgencyTicks=[];
  globalThis.__ironcladStandardTicks=[];
  const source=(await readFile('app/api/internal/agency-tick/route.ts','utf8'))
    .replace("import {env} from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
    .replace("'../../../../lib/servers'","'./servers.mjs'")
    .replace("'../../../../lib/agency-ai'","'./agency.mjs'")
    .replace("'../../../../lib/active-ai'","'./active.mjs'")
    .replace("'../../../../lib/agency-schedule-auth'","'./auth.mjs'");
  await writeFile(path.join(directory,'route.mjs'),ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  await writeFile(path.join(directory,'servers.mjs'),"export async function getServers(){return ['vanguard','forge','horizon'].map(id=>({id,isOpen:true,status:'online'}))}");
  await writeFile(path.join(directory,'agency.mjs'),'export async function advanceAgencyAi(db,now,worlds){globalThis.__ironcladAgencyTicks.push({db,now,worlds});return 18}');
  await writeFile(path.join(directory,'active.mjs'),'export async function advanceScheduledAi(db,id,now){globalThis.__ironcladStandardTicks.push({db,id,now});return 10}');
  await writeFile(path.join(directory,'auth.mjs'),"export async function verifyAgencyScheduleToken(token){return token==='valid'}\nexport async function verifyAgencyCronRequest(request){return request.headers.get('X-Ironclad-Agency-Signature')==='valid-cron'}");
  const {POST}=await import(pathToFileURL(path.join(directory,'route.mjs')));
  const request=token=>new Request('https://arena.example/api/internal/agency-tick',{method:'POST',headers:token?{Authorization:'Bearer '+token}:{}});
  assert.equal((await POST(request(null))).status,401);
  assert.equal((await POST(request('invalid'))).status,401);
  assert.equal(globalThis.__ironcladAgencyTicks.length,0,'Unauthorized calls cannot progress the game.');
  const response=await POST(request('valid'));
  assert.equal(response.status,200);
  assert.equal((await response.json()).actions,210);
  const ticks=globalThis.__ironcladAgencyTicks;
  assert.equal(ticks.length,10);
  assert.ok(ticks.every(tick=>tick.db===globalThis.__ironcladTestEnv.DB&&tick.worlds.length===3));
  for(let i=1;i<ticks.length;i++)assert.equal(ticks[i].now-ticks[i-1].now,60_000);
  assert.deepEqual(globalThis.__ironcladStandardTicks.map(tick=>tick.id),['vanguard','forge','horizon']);
  const cronRequest=new Request('https://arena.example/api/internal/agency-tick',
    {method:'POST',headers:{'X-Ironclad-Agency-Signature':'valid-cron'}});
  const cronResponse=await POST(cronRequest);
  assert.equal(cronResponse.status,200);
  assert.equal((await cronResponse.json()).actions,210);
  assert.equal(ticks.length,20);
  assert.equal(globalThis.__ironcladStandardTicks.length,6);
  console.log('PASS: verified callers advance agency and standard rivals across three worlds.');
}finally{
  delete globalThis.__ironcladTestEnv;
  delete globalThis.__ironcladAgencyTicks;
  delete globalThis.__ironcladStandardTicks;
  await rm(directory,{recursive:true,force:true});
}
