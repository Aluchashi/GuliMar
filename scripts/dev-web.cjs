'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const dirs=['js','shared','maps','client','assets','fonts','character','icons'];
const files=['index.html','style.css','style-menu.css','style-refinements.css','config.js','config.json','scripts/collision-loader.js','manifest.json','manifest.webmanifest'];
function createWebServer() {
  return http.createServer((req,res)=>{
    try {
      const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';
      const target=path.resolve(root,name);
      if(!(files.includes(name)||dirs.includes(name.split('/')[0])) ||
        !target.startsWith(root+path.sep) || !['GET','HEAD'].includes(req.method) || !fs.statSync(target).isFile()) throw Error();
      res.setHeader('Content-Type',types[path.extname(target)]||'application/octet-stream');
      res.setHeader('Cache-Control','no-store');
      if(req.method==='HEAD') res.end();else fs.createReadStream(target).pipe(res);
    } catch {res.writeHead(404);res.end();}
  });
}
module.exports={createWebServer};
if(require.main===module) {
  const port=Number(process.env.WEB_PORT||3000);
  createWebServer().listen(port,'0.0.0.0',()=>console.log('Web: http://localhost:'+port));
}
