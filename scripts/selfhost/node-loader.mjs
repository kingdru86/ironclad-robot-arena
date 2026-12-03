import {registerHooks} from 'node:module';

const shim=new URL('../../lib/selfhost/cloudflare-workers.mjs',import.meta.url).href;
registerHooks({
 resolve(specifier,context,nextResolve){
  if(specifier==='cloudflare:workers')return {url:shim,shortCircuit:true};
  return nextResolve(specifier,context);
 },
});
