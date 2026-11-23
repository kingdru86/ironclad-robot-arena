import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createAiPilot,standardAiNames,agencyRivals} from '../lib/active-ai-engine.js';

const db=new DatabaseSync(':memory:');
try {
  db.exec(`CREATE TABLE active_ai_pilots(server_id TEXT,slot INTEGER,state TEXT,version INTEGER,last_action_at TEXT,
    PRIMARY KEY(server_id,slot));
    CREATE TABLE hall_of_fame_entries(world_id TEXT,user_id TEXT,character_slot INTEGER,
    public_character_id TEXT,character_name TEXT);`);
  const stamp='2026-11-01T00:00:00.000Z';
  const oldNames=new Map([[0,'VEX-1234'],[7,'AI Pilot 08'],[10,'NSA']]);
  for(const [slot,name] of oldNames){
    const pilot=createAiPilot(slot,stamp);
    pilot.build.name=name;pilot.wins=17;
    pilot.build.inventoryV2.silver=345;
    const id=pilot.build.publicCharacterId;
    db.prepare('INSERT INTO active_ai_pilots VALUES (?,?,?,?,?)').run('vanguard',slot,JSON.stringify(pilot),4,stamp);
    db.prepare('INSERT INTO hall_of_fame_entries VALUES (?,?,?,?,?)').run('vanguard','__ironclad_ai_pilots__',slot,id,name);
  }
  db.prepare('INSERT INTO hall_of_fame_entries VALUES (?,?,?,?,?)').run('vanguard','human-user',0,'human-id','Human One');
  const before=db.prepare('SELECT slot,state FROM active_ai_pilots ORDER BY slot').all()
    .map(row=>({slot:row.slot,save:JSON.parse(row.state)}));
  db.exec(await readFile('drizzle/0040_named_ai_robots.sql','utf8'));
  const after=db.prepare('SELECT slot,state,version,last_action_at FROM active_ai_pilots ORDER BY slot').all();
  for(let index=0;index<after.length;index++){
    const row=after[index],pilot=JSON.parse(row.state),old=before[index].save;
    assert.equal(pilot.build.name,row.slot===10?'NSA':standardAiNames[row.slot]);
    assert.equal(pilot.build.publicCharacterId,old.build.publicCharacterId);
    assert.deepEqual(pilot.build.inventoryV2.items,old.build.inventoryV2.items);
    assert.equal(pilot.build.inventoryV2.silver,345);
    assert.deepEqual(pilot.build.progression,old.build.progression);
    assert.equal(pilot.wins,17);
    assert.equal(row.last_action_at,stamp);
    assert.equal(row.version,row.slot===10?4:5);
  }
  assert.deepEqual(db.prepare("SELECT character_name FROM hall_of_fame_entries WHERE user_id='__ironclad_ai_pilots__' ORDER BY character_slot").all()
    .map(row=>row.character_name),[standardAiNames[0],standardAiNames[7],'NSA']);
  assert.equal(db.prepare("SELECT character_name FROM hall_of_fame_entries WHERE user_id='human-user'").get().character_name,'Human One');
  assert.deepEqual(agencyRivals.map(rival=>rival.name),['NSA','NSA Headquarters','CIA','CIA Headquarters','FBI','FBI Headquarters']);
  await import(pathToFileURL(path.resolve('public/game/npc-ai.js')));
  assert.equal(Object.keys(globalThis.IroncladAI.profiles).length,6);
  assert.ok(Object.values(globalThis.IroncladAI.profiles).every(profile=>!/[0-9]/.test(profile.name)));
  const robot=createAiPilot(0);
  for(const tier of ['regular','enhanced','elite','boss','uber','world']){
    const opponent=globalThis.IroncladTurnCombat.create(robot.build,{tier},()=>.5).enemy;
    assert.ok(!/[0-9]/.test(opponent.name)&&opponent.name.includes(' '));
  }
  console.log('PASS: saved AI pilots and rankings receive individual names without changing IDs, gear, progress or human records.');
  console.log('PASS: agency identities stay fixed and local Arena and PvE opponents use names without serial numbers.');
}finally{db.close()}
