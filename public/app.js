let last=null;
const $=s=>document.querySelector(s);
const sel=$("#spread");
Object.keys(SPREADS).forEach(k=>sel.add(new Option(k,k)));
// Fisher-Yates with crypto randomness
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
$("#draw").onclick=()=>{
  const pos=SPREADS[sel.value], deck=shuffle(DECK), out=$("#cards"), steps=[];
  out.innerHTML="";last=null;$("#read").hidden=false;$("#reading").textContent="";
  pos.forEach((p,i)=>{
    const c=deck[i], rev=crypto.getRandomValues(new Uint8Array(1))[0]%4===0; // 25% reversed
    const el=document.createElement("div");el.className="slot";
    el.innerHTML=`<h3>${p}</h3><div class="card ${rev?"rev":""}" style="animation-delay:${i*.25}s"><img src="${c.img}" alt="${c.name}"></div><b class="nm">${c.name}</b> <small>${rev?"Reversed":"Upright"}</small><p>${rev?c.rev:c.up}</p>`;
    out.append(el);
    (last=last||{spread:sel.value,question:$("#question").value,cards:[]}).cards.push({position:p,name:c.name,reversed:rev,meaning:rev?c.rev:c.up});
    steps.push(`${i+1}. ${p}: ${c.name}${rev?" (reversed)":""}`);
  });
  $("#log").textContent=`Deck: ${DECK.length} cards → shuffled (Fisher-Yates) → dealt top ${pos.length}. Each card has a 1 in 4 chance of being reversed.\n`+steps.join("\n");
};
function toRoman(n){return n===0?"0":["","I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI"][n]}

$("#read").onclick=async()=>{
  const el=$("#reading");el.textContent="The reader is thinking...";
  try{const r=await fetch("/api/reading",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(last)});
    const j=await r.json();el.textContent=j.text||j.error||"Something went wrong.";}
  catch{el.textContent="Could not reach the server."}
};
