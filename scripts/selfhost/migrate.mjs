import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import mysql from 'mysql2/promise';
import {mysqlConfig} from '../../lib/selfhost/mysql-adapter.mjs';

const migrationDir=fileURLToPath(new URL('../../mysql/',import.meta.url));
const connection=await mysql.createConnection(mysqlConfig());
try{
 const [lockRows]=await connection.query("SELECT GET_LOCK('ironclad-schema-migrations',30) AS acquired");
 if(lockRows[0].acquired!==1)throw Error('Another schema migration is running.');
 await connection.query(`CREATE TABLE IF NOT EXISTS ironclad_schema_migrations (
  name VARCHAR(160) PRIMARY KEY,sha256 CHAR(64) NOT NULL,status VARCHAR(16) NOT NULL,
  applied_at VARCHAR(32) NULL
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
 for(const name of readdirSync(migrationDir).filter(file=>/^\d{4}_.+\.sql$/.test(file)).sort()){
  const source=readFileSync(path.join(migrationDir,name),'utf8').replace(/\r\n/g,'\n');
  const hash=createHash('sha256').update(source).digest('hex');
  const [[existing]]=await connection.execute('SELECT sha256,status FROM ironclad_schema_migrations WHERE name=?',[name]);
  if(existing){
   if(existing.sha256!==hash||existing.status!=='applied')throw Error(`Migration ${name} differs or previously failed; restore from backup and resolve manually.`);
   continue;
  }
  if(name==='0001_baseline.sql'){
   const [[count]]=await connection.query("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name<>'ironclad_schema_migrations'");
   if(count.n)throw Error('Baseline requires an empty MySQL database; existing tables were left untouched.');
  }
  await connection.execute('INSERT INTO ironclad_schema_migrations(name,sha256,status) VALUES (?,?,?)',[name,hash,'started']);
  try{
   const statements=source.replace(/^\s*--[^\n]*$/gm,'').split(/;\s*\r?\n\s*\r?\n/).map(part=>part.trim().replace(/;$/,'')).filter(Boolean);
   for(const statement of statements)await connection.query(statement);
   await connection.execute("UPDATE ironclad_schema_migrations SET status='applied',applied_at=? WHERE name=?",[new Date().toISOString(),name]);
   console.log(`Applied ${name} (${statements.length} statements).`);
  }catch(error){
   await connection.execute("UPDATE ironclad_schema_migrations SET status='failed' WHERE name=?",[name]);
   throw error;
  }
 }
}finally{
 try{await connection.query("SELECT RELEASE_LOCK('ironclad-schema-migrations')");}catch{}
 await connection.end();
}
