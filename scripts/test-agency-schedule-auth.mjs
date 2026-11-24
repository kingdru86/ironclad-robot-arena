import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';

const directory=await mkdtemp(path.join(os.tmpdir(),'ironclad-agency-auth-'));
try {
  const source=await readFile('lib/agency-schedule-auth.ts','utf8');
  await writeFile(path.join(directory,'auth.mjs'),ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  const {verifyAgencyScheduleToken}=await import(pathToFileURL(path.join(directory,'auth.mjs')));
  const keypair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,
    publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const jwk={...await crypto.subtle.exportKey('jwk',keypair.publicKey),kid:'agency-test',alg:'RS256',use:'sig'};
  const fetchKeys=async()=>Response.json({keys:[jwk]});
  const now=Date.now(),seconds=Math.floor(now/1000);
  const claims={iss:'https://token.actions.githubusercontent.com',aud:'ironclad-agency-ai',
    repository_id:'1435429367',repository:'kingdru86/ironclad-robot-arena',ref:'refs/heads/main',
    workflow_ref:'kingdru86/ironclad-robot-arena/.github/workflows/agency-rival-schedule.yml@refs/heads/main',
    event_name:'schedule',iat:seconds,nbf:seconds,exp:seconds+300};
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const sign=async payload=>{
    const content=encode({alg:'RS256',kid:'agency-test',typ:'JWT'})+'.'+encode(payload);
    const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keypair.privateKey,new TextEncoder().encode(content));
    return content+'.'+Buffer.from(signature).toString('base64url');
  };
  const token=await sign(claims);
  assert.equal(await verifyAgencyScheduleToken(token,now,fetchKeys),true);
  assert.equal(await verifyAgencyScheduleToken(token.slice(0,-2)+'aa',now,fetchKeys),false,'A forged signature is rejected.');
  assert.equal(await verifyAgencyScheduleToken(await sign({...claims,workflow_ref:'another-workflow'}),now,fetchKeys),false);
  assert.equal(await verifyAgencyScheduleToken(await sign({...claims,repository_id:'other-repo'}),now,fetchKeys),false);
  assert.equal(await verifyAgencyScheduleToken(await sign({...claims,event_name:'pull_request'}),now,fetchKeys),false);
  assert.equal(await verifyAgencyScheduleToken(token,now+900_000,fetchKeys),false,'Expired workflow tokens cannot replay.');
  assert.equal(await verifyAgencyScheduleToken(token,now,async()=>Response.json({keys:[]})),false,'Unknown signing keys are rejected.');
  console.log('PASS: only current, correctly signed GitHub schedule tokens from the main workflow can trigger agency AI.');
}finally{await rm(directory,{recursive:true,force:true})}
