export async function runAgencyTick(database,scheduledTime=Date.now()){
 const {default:handler}=await import('../../dist/standalone/dist/server/index.js');
 const pending=[];
 await handler.scheduled({scheduledTime},{DB:database},{waitUntil(promise){pending.push(promise);}});
 await Promise.all(pending);
}
