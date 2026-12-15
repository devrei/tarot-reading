const http=require("http"),fs=require("fs"),path=require("path");
const root=path.join(__dirname,"public");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css"};
const MODEL=process.env.OPENROUTER_MODEL||"openrouter/free";
async function reading(req,res){
  if(!process.env.OPENROUTER_API_KEY)return res.writeHead(503,{"Content-Type":"application/json"}).end(JSON.stringify({error:"OPENROUTER_API_KEY is not set on the server."}));
  let body="";for await(const c of req){body+=c;if(body.length>20000)return res.writeHead(413).end()}
  let q;try{q=JSON.parse(body)}catch{return res.writeHead(400).end()}
  const cards=(Array.isArray(q.cards)?q.cards:[]).slice(0,10).map(c=>`- ${String(c.position).slice(0,40)}: ${String(c.name).slice(0,40)}${c.reversed?" (reversed)":""} - ${String(c.meaning).slice(0,200)}`).join("\n");
  const prompt=`Spread: ${String(q.spread).slice(0,60)}\nQuestion: ${String(q.question||"(none, general reading)").slice(0,300)}\nCards:\n${cards}`;
  try{
    const r=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+process.env.OPENROUTER_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({model:MODEL,messages:[{role:"system",content:"You are a thoughtful tarot reader. Interpret the cards given, position by position, then weave them into one short reflective summary (under 220 words). Be warm and concrete, treat this as reflection and entertainment, never predict death, illness or finances as fact."},{role:"user",content:prompt}]})});
    const j=await r.json();
    const text=j.choices&&j.choices[0]&&j.choices[0].message.content;
    if(!text)return res.writeHead(502,{"Content-Type":"application/json"}).end(JSON.stringify({error:(j.error&&j.error.message)||"The model returned no text. Try again."}));
    res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({text}));
  }catch(e){res.writeHead(502,{"Content-Type":"application/json"}).end(JSON.stringify({error:"Could not reach OpenRouter."}))}
}
http.createServer((req,res)=>{
  if(req.method==="POST"&&req.url==="/api/reading")return reading(req,res);
  let p=path.normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[\/\\])+/,"");
  if(p.endsWith("/"))p+="index.html";
  const f=path.join(root,p);
  if(!f.startsWith(root))return res.writeHead(403).end();
  fs.readFile(f,(e,d)=>{
    if(e)return res.writeHead(404).end("Not found");
    res.writeHead(200,{"Content-Type":(types[path.extname(f)]||"application/octet-stream")+"; charset=utf-8"}).end(d);
  });
}).listen(process.env.PORT||8080,"0.0.0.0");
