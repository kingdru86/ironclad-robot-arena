import {createMySqlAdapter} from '../../lib/selfhost/mysql-adapter.mjs';
import {runAgencyTick} from './agency-tick-core.mjs';

if(process.env.IRONCLAD_SELF_HOSTED!=='1')throw Error('Self-hosted mode must be enabled.');
const database=createMySqlAdapter();
try{
 await database.prepare('SELECT 1 AS ok').first();
 await runAgencyTick(database);
 console.log('Agency progression tick completed.');
}catch(error){
 console.error('Agency progression tick failed:',error);
 process.exitCode=1;
}finally{
 try{await database.close();}
 catch(error){console.error('Agency database shutdown failed:',error);process.exitCode=1;}
 // The built game may retain idle handles after a scheduled run; cron must exit.
 process.exit(process.exitCode||0);
}
