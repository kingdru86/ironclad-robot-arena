import mysql from 'mysql2/promise';
import {readFileSync} from 'node:fs';

export function mysqlConfig(environment=process.env){
 const {MYSQL_HOST,MYSQL_USER,MYSQL_PASSWORD,MYSQL_DATABASE}=environment;
 if(!MYSQL_HOST||!MYSQL_USER||!MYSQL_PASSWORD||!MYSQL_DATABASE)throw Error('MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD and MYSQL_DATABASE are required.');
 const port=Number(environment.MYSQL_PORT||3306);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid MYSQL_PORT.');
 return {host:MYSQL_HOST,port,user:MYSQL_USER,password:MYSQL_PASSWORD,database:MYSQL_DATABASE,
  charset:'utf8mb4',flags:'-FOUND_ROWS',waitForConnections:true,connectionLimit:10,supportBigNumbers:true,bigNumberStrings:false,
  ...(environment.MYSQL_SSL_CA?{ssl:{ca:readFileSync(environment.MYSQL_SSL_CA,'utf8')}}:{})};
}

// Keep SQLite's scalar JSON behavior. MySQL JSON_EXTRACT returns JSON-quoted strings.
export function mysqlSql(sql){
 let output=sql.replace(/json_extract\(\s*([a-zA-Z_][\w.]*)\s*,\s*('[^']+')\s*\)/gi,'JSON_UNQUOTE(JSON_EXTRACT($1,$2))')
  .replace(/\bjson\(\s*'null'\s*\)/gi,()=>"JSON_EXTRACT('null','$')")
  .replace(/\bAS INTEGER\b/gi,'AS SIGNED').replace(/\bAS TEXT\b/gi,'AS CHAR')
  .replace(/COLLATE\s+NOCASE/gi,'COLLATE utf8mb4_general_ci')
  .replace(/ESCAPE\s+'\\'/gi,"ESCAPE '\\\\'")
  .replace(/MAX\(last_activity,\s*\?\)/gi,'GREATEST(last_activity,?)')
  .replace(/\bchanges\(\)/gi,'ROW_COUNT()')
  .replace(/\(SELECT\s+COALESCE\(MAX\(cell_number\)\s*\+\s*1,\s*1000000\)\s+FROM\s+player_accounts\)/gi,
   '(SELECT COALESCE(MAX(cell_number)+1,1000000) FROM (SELECT cell_number FROM player_accounts) AS sequence)');
 const conflict=/\s+ON CONFLICT\s*\(([^)]+)\)\s+DO\s+(NOTHING|UPDATE\s+SET\s+[\s\S]+)$/i.exec(output);
 if(conflict){
  const key=conflict[1].split(',')[0].trim();
  const table=/^\s*INSERT\s+INTO\s+([a-zA-Z_][\w]*)/i.exec(output)?.[1];
  if(!table)throw Error('Unsupported SQLite upsert target.');
  let update=conflict[2].toUpperCase()==='NOTHING'?`${key}=VALUES(${key})`:
   conflict[2].replace(/^UPDATE\s+SET\s+/i,'').replace(/\bexcluded\.([a-zA-Z_][\w]*)/gi,'VALUES($1)');
  const condition=/\s+WHERE\s+([^]+)$/i.exec(update);
  if(condition){
   update=update.slice(0,condition.index).split(',').map(assignment=>{
    const match=/^\s*([a-zA-Z_][\w]*)\s*=([^]+)$/.exec(assignment);
    if(!match)throw Error('Unsupported conditional SQLite upsert.');
    return `${match[1]}=IF(${condition[1].trim()},${match[2].trim()},${match[1]})`;
   }).join(',');
  }
  output=output.slice(0,conflict.index)+` ON DUPLICATE KEY UPDATE ${update}`;
 }
 if(/\bON CONFLICT\b|\bRETURNING\b|\bINSERT OR\b/i.test(output))throw Error('Unsupported SQLite statement in MySQL adapter.');
 return output;
}

class Statement{
 constructor(db,sql,values=[]){this.db=db;this.sql=mysqlSql(sql);this.values=values;}
 bind(...values){return new Statement(this.db,this.sql,values);}
 async execute(connection){
  const [rows]=await connection.execute(this.sql,this.values);
  const result=Array.isArray(rows)?rows:[];
  const changes=Array.isArray(rows)?0:rows.affectedRows||0;
  return {success:true,results:result,meta:{changes,last_row_id:Array.isArray(rows)?0:rows.insertId||0}};
 }
 async all(){return this.db.execute(this);}
 async first(){return (await this.all()).results[0]??null;}
 async run(){return this.db.execute(this);}
}

export class MySqlD1Adapter{
 constructor(pool){this.pool=pool;}
 prepare(sql){return new Statement(this,sql);}
 async execute(statement){const connection=await this.pool.getConnection();try{return await statement.execute(connection);}finally{connection.release();}}
 async batch(statements){
  const connection=await this.pool.getConnection();
  try{
   await connection.beginTransaction();
   const results=[];
   for(const statement of statements)results.push(await statement.execute(connection));
   await connection.commit();
   return results;
  }catch(error){await connection.rollback();throw error;}
  finally{connection.release();}
 }
 async close(){await this.pool.end();}
}

export function createMySqlAdapter(environment=process.env){return new MySqlD1Adapter(mysql.createPool(mysqlConfig(environment)));}
