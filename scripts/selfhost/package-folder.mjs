import {chmodSync,cpSync,existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=process.argv[2]&&path.resolve(process.argv[2]);
if(!output)throw Error('Usage: node scripts/selfhost/package-folder.mjs OUTPUT_FOLDER (run after the self-hosted build, on the server OS)');
if(existsSync(output)&&readdirSync(output).length)throw Error('Choose an empty output folder; existing files were left untouched.');
mkdirSync(output,{recursive:true});
const standalone=path.join(root,'dist','standalone');
if(!existsSync(path.join(standalone,'server.js')))throw Error('Build the self-hosted standalone game before packaging.');
cpSync(standalone,path.join(output,'dist','standalone'),{recursive:true,dereference:true});

function copy(source,target){
 mkdirSync(path.dirname(path.join(output,target)),{recursive:true});
 cpSync(path.join(root,source),path.join(output,target),{recursive:true,dereference:true});
}
for(const name of ['start.mjs','gateway.mjs','node-loader.mjs','migrate.mjs','backup.mjs','healthcheck.mjs','agency-tick.mjs','agency-tick-core.mjs'])
 copy(`scripts/selfhost/${name}`,`scripts/selfhost/${name}`);
for(const name of ['mysql-adapter.mjs','cloudflare-workers.mjs'])copy(`lib/selfhost/${name}`,`lib/selfhost/${name}`);
copy('mysql','mysql');
copy('.env.folder.example','.env.example');
copy('.env.domain.example','.env.domain.example');
copy('deploy/nginx-folder-lan.conf.example','nginx-folder-lan.conf.example');
copy('deploy/nginx-folder-domain.conf.example','nginx-folder-domain.conf.example');
copy('FOLDER-INSTALL.md','README-FIRST.md');
copy('DROP-IN-UPDATES.md','UPDATING.md');
copy('SELF-HOSTING.md','SELF-HOSTING.md');
copy('run-container.sh','run-container.sh');

const require=createRequire(import.meta.url),visited=new Set();
function packageFile(name,from,refFile){
 let entry;
 try{entry=from.resolve(`${name}/package.json`);}catch{}
 if(entry)return entry;
 try{entry=from.resolve(name);}catch{}
 if(!entry){
  let parent=path.dirname(refFile);
  while(true){
   for(const candidate of [path.join(parent,'node_modules',...name.split('/'),'package.json'),path.join(parent,...name.split('/'),'package.json')])
    if(existsSync(candidate))return candidate;
   const next=path.dirname(parent);
   if(next===parent)break;
   parent=next;
  }
  throw Error(`Could not package runtime dependency ${name}.`);
 }
 let directory=path.dirname(entry);
 while(true){
  const manifest=path.join(directory,'package.json');
  if(existsSync(manifest)&&JSON.parse(readFileSync(manifest,'utf8')).name===name)return manifest;
  const parent=path.dirname(directory);
  if(parent===directory)throw Error(`Could not package runtime dependency ${name}.`);
  directory=parent;
 }
}
function include(name,from,refFile=path.join(root,'package.json')){
 if(visited.has(name))return;
 const manifest=packageFile(name,from,refFile),pkg=JSON.parse(readFileSync(manifest,'utf8'));
 visited.add(name);
 const destination=path.join(output,'node_modules',...name.split('/'));
 mkdirSync(path.dirname(destination),{recursive:true});
 cpSync(path.dirname(manifest),destination,{recursive:true,dereference:true});
 const nested=createRequire(manifest);
 for(const dependency of Object.keys(pkg.dependencies||{}))include(dependency,nested,manifest);
}
const project=JSON.parse(readFileSync(path.join(root,'package.json'),'utf8'));
for(const name of Object.keys(project.dependencies||{}))include(name,require);
include('react-server-dom-webpack',require);
writeFileSync(path.join(output,'package.json'),JSON.stringify({private:true,type:'module',engines:{node:'>=24'}},null,2)+'\n');
const launcher=path.join(output,'run-ironclad.sh');
writeFileSync(launcher,'#!/bin/sh\nset -eu\ncd "$(dirname "$0")"\nexec node --env-file=.env --import ./scripts/selfhost/node-loader.mjs scripts/selfhost/start.mjs\n');
chmodSync(launcher,0o755);
const agencyLauncher=path.join(output,'run-agencies.sh');
writeFileSync(agencyLauncher,'#!/bin/sh\nset -eu\ncd "$(dirname "$0")"\nexec node --env-file=.env --import ./scripts/selfhost/node-loader.mjs scripts/selfhost/agency-tick.mjs\n');
chmodSync(agencyLauncher,0o755);
console.log(`Folder release ready: ${output} (${visited.size} MySQL runtime packages).`);
