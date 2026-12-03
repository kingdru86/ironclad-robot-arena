import http from 'node:http';

const host=new URL(process.env.IRONCLAD_PUBLIC_ORIGIN).host;
function probe(path){
 return new Promise(resolve=>{
  const request=http.request({hostname:'127.0.0.1',port:8080,path,headers:{Host:host,'X-Ironclad-Proxy-Secret':process.env.IRONCLAD_PROXY_SECRET||''}},response=>{
   response.resume();resolve(response.statusCode===200);
  });
  request.setTimeout(4000,()=>request.destroy());
  request.on('error',()=>resolve(false));
  request.end();
 });
}
const [database,app]=await Promise.all([probe('/health'),probe('/login')]);
process.exit(database&&app?0:1);
