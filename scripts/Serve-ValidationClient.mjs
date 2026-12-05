// Stable production Angular assets for long browser tests; same local API authentication/proxy boundary.
import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
const root=resolve('src/frontend/dist/client/browser');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 if(!['localhost:4200','127.0.0.1:4200'].includes(req.headers.host)){res.writeHead(403).end();return;}
 if(req.url.startsWith('/api/')){
  const upstream=http.request({hostname:'127.0.0.1',port:5274,path:req.url,method:req.method,headers:{...req.headers,host:'localhost:4200'}},reply=>{res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);reply.on('error',()=>res.destroy());});
  upstream.on('error',()=>{if(res.headersSent)res.destroy();else res.writeHead(503,{'Content-Type':'application/json'}).end('{"code":"backend_unavailable","error":"Could not reach the local API. Start the backend and synchronize."}');});
  req.on('aborted',()=>upstream.destroy());res.on('close',()=>upstream.destroy());req.pipe(upstream);return;
 }
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let path=resolve(root,'.'+pathname);
  if(path!==root&&!path.startsWith(root+sep)){res.writeHead(403).end();return;}
  if(path===root||(await stat(path).catch(()=>null))?.isDirectory())path=resolve(root,'index.html');
  const bytes=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]??'application/octet-stream','Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:bytes);
 }catch{res.writeHead(404).end();}
});
server.listen(4200,'127.0.0.1',()=>console.log('Production Angular validation client ready on http://localhost:4200; local authenticated API proxy only.'));
