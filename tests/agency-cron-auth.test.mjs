import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import test from 'node:test';
import {verifyAgencyCronRequest} from '../lib/agency-schedule-auth.ts';

const url='https://ironclad-robot-arena.drewpeters1986.chatgpt.site/api/internal/agency-tick';
const secret='c'.repeat(64);
const now=1_796_644_800_000;
function signedRequest(time=now,method='POST',path=url) {
  const stamp=String(time);
  const signature=createHmac('sha256',secret).update(`POST\n/api/internal/agency-tick\n${stamp}`).digest('hex');
  return new Request(path,{method,headers:{'X-Ironclad-Agency-Timestamp':stamp,
    'X-Ironclad-Agency-Signature':signature}});
}

test('private cron signatures authenticate only fresh, correctly scoped requests',async()=>{
  assert.equal(await verifyAgencyCronRequest(signedRequest(),secret,now),true);
  assert.equal(await verifyAgencyCronRequest(signedRequest(now-91_000),secret,now),false);
  assert.equal(await verifyAgencyCronRequest(signedRequest(now+91_000),secret,now),false);
  assert.equal(await verifyAgencyCronRequest(signedRequest(),undefined,now),false);
  assert.equal(await verifyAgencyCronRequest(signedRequest(),'bad-secret',now),false);
  assert.equal(await verifyAgencyCronRequest(signedRequest(now,'GET'),secret,now),false);
  assert.equal(await verifyAgencyCronRequest(signedRequest(now,'POST',url+'/other'),secret,now),false);
  const tampered=signedRequest();
  tampered.headers.set('X-Ironclad-Agency-Signature','0'.repeat(64));
  assert.equal(await verifyAgencyCronRequest(tampered,secret,now),false);
});
