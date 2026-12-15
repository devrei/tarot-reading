const http=require("http"),fs=require("fs"),path=require("path");
const root=path.join(__dirname,"public");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css"};
http.createServer((req,res)=>{
  let p=path.normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[\/\\])+/,"");
  if(p.endsWith("/"))p+="index.html";
  const f=path.join(root,p);
  if(!f.startsWith(root))return res.writeHead(403).end();
  fs.readFile(f,(e,d)=>{
    if(e)return res.writeHead(404).end("Not found");
    res.writeHead(200,{"Content-Type":(types[path.extname(f)]||"application/octet-stream")+"; charset=utf-8"}).end(d);
  });
}).listen(process.env.PORT||8080,"0.0.0.0");
