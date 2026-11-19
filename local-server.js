// Local preview server: PORT=8791 node local-server.js (serves the repository root).
// Supports HTTP Range (206 Partial Content) like GitHub Pages: the global player restores the position of a preview
// after a page change by seeking, and a server without Range makes every preview start again from 0.
const http=require('http'),fs=require('fs'),path=require('path');
const root=process.cwd();
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.woff2':'font/woff2','.xml':'application/xml','.txt':'text/plain; charset=utf-8','.json':'application/json'};
http.createServer((req,res)=>{
  let u;try{u=decodeURIComponent(req.url.split('?')[0])}catch(e){res.writeHead(400);return res.end()}
  if(u.endsWith('/'))u+='index.html';
  const file=path.join(root,u);
  if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
  fs.stat(file,(err,st)=>{
    if(err||!st.isFile()){res.writeHead(404);return res.end('Not found')}
    const type=types[path.extname(file).toLowerCase()]||'application/octet-stream';
    const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
    if(range&&(range[1]!==''||range[2]!=='')){
      let start=range[1]===''?Math.max(0,st.size-Number(range[2])):Number(range[1]);
      let end=range[1]!==''&&range[2]!==''?Math.min(Number(range[2]),st.size-1):st.size-1;
      if(!(start<=end&&start<st.size)){res.writeHead(416,{'Content-Range':'bytes */'+st.size});return res.end()}
      res.writeHead(206,{'Content-Type':type,'Content-Range':`bytes ${start}-${end}/${st.size}`,'Content-Length':end-start+1,'Accept-Ranges':'bytes'});
      return req.method==='HEAD'?res.end():fs.createReadStream(file,{start,end}).pipe(res);
    }
    res.writeHead(200,{'Content-Type':type,'Content-Length':st.size,'Accept-Ranges':'bytes'});
    req.method==='HEAD'?res.end():fs.createReadStream(file).pipe(res);
  });
}).listen(process.env.PORT||8791,'127.0.0.1');
