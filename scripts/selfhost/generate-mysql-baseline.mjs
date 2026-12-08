import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../../',import.meta.url));
const sqlite=new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys=OFF');
for(const name of readdirSync(path.join(root,'drizzle')).filter(name=>/^\d{4}_.+\.sql$/.test(name)).sort()){
 const source=readFileSync(path.join(root,'drizzle',name),'utf8');
 for(const part of source.split(/-->\s*statement-breakpoint/)){
  const sql=part.replace(/^\s*--[^\n]*$/gm,'').trim();
  if(sql)sqlite.exec(sql);
 }
}
const objects=sqlite.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE type IN ('table','index') AND name NOT LIKE 'sqlite_%' AND sql IS NOT NULL ORDER BY rowid").all();
const indexed=new Map();
for(const object of objects.filter(row=>row.type==='table')){
 const columns=new Set();
 for(const column of sqlite.prepare(`PRAGMA table_info(\`${object.name}\`)`).all())if(column.pk)columns.add(column.name);
 indexed.set(object.name,columns);
}
for(const object of objects.filter(row=>row.type==='index')){
 const columns=indexed.get(object.tbl_name);
 for(const part of sqlite.prepare(`PRAGMA index_info(\`${object.name}\`)`).all())if(part.name)columns.add(part.name);
}
function convertTable(object){
 let sql=object.sql.replace(/"([a-zA-Z_][\w]*)"/g,'`$1`');
 sql=sql.replace(/(?:`([^`]+)`|\b([a-zA-Z_][a-zA-Z_0-9]*))\s+text\b/gi,(match,quoted,bare,offset)=>{
  const name=quoted||bare;
  const remainder=sql.slice(offset+match.length).split(/[,\n]/,1)[0];
  const isKey=indexed.get(object.name)?.has(name)||/PRIMARY KEY/i.test(remainder);
  const type=name==='email'&&isKey?'VARCHAR(254)':isKey?'VARCHAR(96)':/\bDEFAULT\b/i.test(remainder)?'VARCHAR(255)':'LONGTEXT';
  return `${quoted?'`'+name+'`':name} ${type}`;
 });
 sql=sql.replace(/\binteger\b/gi,'BIGINT').replace(/\breal\b/gi,'DOUBLE');
 return sql.replace(/;?\s*$/,'')+' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;';
}
const lines=['-- Generated from every SQLite migration through 0040. Fresh MySQL installs only.','-- Do not edit this baseline after a production database has been initialized.'];
for(const object of objects)lines.push(object.type==='table'?convertTable(object):object.sql.replace(/"([a-zA-Z_][\w]*)"/g,'`$1`').replace(/;?\s*$/,'')+';');
const output=path.join(root,'mysql','0001_baseline.sql');
mkdirSync(path.dirname(output),{recursive:true});
writeFileSync(output,(lines.join('\n\n')+'\n').replace(/\r\n/g,'\n'));
console.log(`Generated ${objects.filter(row=>row.type==='table').length} tables and ${objects.filter(row=>row.type==='index').length} indexes in ${output}`);
