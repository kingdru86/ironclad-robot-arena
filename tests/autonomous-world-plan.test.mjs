import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD_JOBS,planWorldJobs} from '../lib/autonomous-world-plan.mjs';

test('all background jobs remain disabled until explicitly enabled',()=>{
 assert.deepEqual(planWorldJobs({worldId:'eternal-1',nowMs:0}),[]);
 assert.equal(Object.keys(WORLD_JOBS).length,6);
});
test('same world and time produce stable idempotency keys',()=>{
 const args={worldId:'seasonal-round-5',nowMs:7_200_000,enabled:{wasteland_events:true,npc_shop_restock:true}};
 assert.deepEqual(planWorldJobs(args),planWorldJobs(args));
 assert.deepEqual(planWorldJobs(args).map(x=>x.kind),['wasteland_events','npc_shop_restock']);
});
test('completed window is not planned twice, next window becomes due',()=>{
 const x={worldId:'eternal-1',nowMs:7_200_000,enabled:{wasteland_events:true},lastCompletedMs:{wasteland_events:7_200_000}};
 assert.equal(planWorldJobs(x).length,0);
 assert.equal(planWorldJobs({...x,nowMs:10_800_000}).length,1);
});
test('world/round isolation is part of every event key',()=>{
 const a=planWorldJobs({worldId:'blitz-1',nowMs:0,enabled:{economy_audit:true}});
 const b=planWorldJobs({worldId:'blitz-2',nowMs:0,enabled:{economy_audit:true}});
 assert.notEqual(a[0].eventKey,b[0].eventKey);
});
test('invalid identities and timestamps fail closed',()=>{
 assert.throws(()=>planWorldJobs({worldId:'../../bad',nowMs:0}),RangeError);
 assert.throws(()=>planWorldJobs({worldId:'eternal-1',nowMs:NaN}),RangeError);
 assert.throws(()=>planWorldJobs({worldId:'eternal-1',nowMs:10,enabled:{wasteland_events:true},lastCompletedMs:{wasteland_events:11}}),RangeError);
});
