import assert from 'node:assert/strict';
import {createMySqlAdapter,mysqlSql} from '../../lib/selfhost/mysql-adapter.mjs';

assert.match(mysqlSql("SELECT json_extract(state,'$.level') FROM active_ai_pilots"),/JSON_UNQUOTE\(JSON_EXTRACT/);
assert.match(mysqlSql('INSERT INTO sample(id) VALUES (?) ON CONFLICT(id) DO NOTHING'),/ON DUPLICATE KEY UPDATE id=VALUES\(id\)/);
assert.match(mysqlSql('INSERT INTO sample(id,version) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version WHERE excluded.version>=sample.version'),/version=IF\(VALUES\(version\)>=sample.version,VALUES\(version\),version\)/);
assert.match(mysqlSql("UPDATE sample SET state=json_set(state,'$.battle',json('null'))"),/JSON_EXTRACT\('null','\$'\)/);
assert.match(mysqlSql('INSERT INTO sample(id) SELECT ? WHERE changes()>0'),/WHERE ROW_COUNT\(\)>0/);
assert.throws(()=>mysqlSql('INSERT OR IGNORE INTO sample VALUES (1)'),/Unsupported SQLite/);
const db=createMySqlAdapter();
try{
 const tables=await db.prepare("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name<>'ironclad_schema_migrations'").first();
 assert.equal(Number(tables.n),39);
 await db.pool.query('CREATE TABLE ironclad_adapter_test (id VARCHAR(96) PRIMARY KEY, state LONGTEXT NOT NULL, version BIGINT NOT NULL)');
 try{
  await db.prepare('INSERT INTO ironclad_adapter_test(id,state,version) VALUES (?,?,?)').bind('one',JSON.stringify({level:1}),1).run();
  assert.equal((await db.prepare("SELECT json_extract(state,'$.level') AS level FROM ironclad_adapter_test WHERE id=?").bind('one').first()).level,'1');
  assert.equal((await db.prepare('INSERT INTO ironclad_adapter_test(id,state,version) VALUES (?,?,?) ON CONFLICT(id) DO NOTHING').bind('one','{}',2).run()).meta.changes,0);
  assert.equal((await db.prepare('INSERT INTO ironclad_adapter_test(id,state,version) SELECT id,state,version FROM ironclad_adapter_test WHERE id=? ON CONFLICT(id) DO NOTHING').bind('one').run()).meta.changes,0);
  assert.equal((await db.prepare('INSERT INTO ironclad_adapter_test(id,state,version) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version').bind('one','{}',3).run()).meta.changes,2);
  await db.prepare('INSERT INTO ironclad_adapter_test(id,state,version) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version WHERE excluded.version>=ironclad_adapter_test.version').bind('one','{}',2).run();
  assert.equal((await db.prepare('SELECT version FROM ironclad_adapter_test WHERE id=?').bind('one').first()).version,3);
  const guarded=await db.batch([
   db.prepare('UPDATE ironclad_adapter_test SET version=version+1 WHERE id=?').bind('one'),
   db.prepare('INSERT INTO ironclad_adapter_test(id,state,version) SELECT ?,?,? WHERE changes()>0').bind('guarded','{}',1),
  ]);
  assert.equal(guarded[1].meta.changes,1);
  await db.prepare('DELETE FROM ironclad_adapter_test WHERE id=?').bind('guarded').run();
  await db.prepare('UPDATE ironclad_adapter_test SET version=version-1 WHERE id=?').bind('one').run();
  await db.prepare("UPDATE ironclad_adapter_test SET state=json_set(state,'$.battle',json('null')) WHERE id=?").bind('one').run();
  assert.equal(JSON.parse((await db.prepare('SELECT state FROM ironclad_adapter_test WHERE id=?').bind('one').first()).state).battle,null);
  await assert.rejects(db.batch([
   db.prepare('UPDATE ironclad_adapter_test SET version=? WHERE id=?').bind(9,'one'),
   db.prepare('INSERT INTO ironclad_adapter_test(id,state,version) VALUES (?,?,?)').bind('one','{}',10),
  ]));
  assert.equal((await db.prepare('SELECT version FROM ironclad_adapter_test WHERE id=?').bind('one').first()).version,3);
  console.log('PASS: MySQL schema, JSON, upserts, D1 result shape, and transaction rollback.');
 }finally{await db.pool.query('DROP TABLE ironclad_adapter_test');}
}finally{await db.close();}
