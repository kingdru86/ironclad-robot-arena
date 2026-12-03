const response=await fetch('http://127.0.0.1:8080/health',{
 headers:{Host:new URL(process.env.IRONCLAD_PUBLIC_ORIGIN).host,'X-Ironclad-Proxy-Secret':process.env.IRONCLAD_PROXY_SECRET||''},
 signal:AbortSignal.timeout(4000),
});
process.exit(response.ok?0:1);
