import {spawn} from 'node:child_process';
import {createWriteStream,mkdirSync,renameSync,unlinkSync} from 'node:fs';
import {createGzip} from 'node:zlib';
import path from 'node:path';
import {mysqlConfig} from '../../lib/selfhost/mysql-adapter.mjs';

const config=mysqlConfig();
const directory=process.env.IRONCLAD_BACKUP_DIR||'/backups';
mkdirSync(directory,{recursive:true,mode:0o700});
const stamp=new Date().toISOString().replaceAll(':','-');
const filename=path.join(directory,`ironclad-${stamp}.sql.gz`),temporary=filename+'.partial';
const dump=spawn('mysqldump',['--single-transaction','--quick','--routines','--triggers','--hex-blob',
 ...(process.env.MYSQL_SSL_CA?['--ssl','--ssl-verify-server-cert','--ssl-ca',process.env.MYSQL_SSL_CA]:[]),
 '--default-character-set=utf8mb4','--host',config.host,'--port',String(config.port),'--user',config.user,
 '--databases',config.database],{env:{...process.env,MYSQL_PWD:config.password},stdio:['ignore','pipe','inherit']});
const file=createWriteStream(temporary,{mode:0o600,flags:'wx'});
dump.stdout.pipe(createGzip()).pipe(file);
const code=await new Promise((resolve,reject)=>{dump.on('error',reject);dump.on('exit',resolve);});
await new Promise((resolve,reject)=>{file.on('finish',resolve);file.on('error',reject);});
if(code!==0){unlinkSync(temporary);throw Error(`mysqldump failed with status ${code}.`);}
renameSync(temporary,filename);
console.log(filename);
