const $=s=>document.querySelector(s);
const sel=$("#spread");
Object.keys(SPREADS).forEach(k=>sel.add(new Option(k,k)));
// Fisher-Yates with crypto randomness
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
$("#draw").onclick=()=>{
  const pos=SPREADS[sel.value], deck=shuffle(DECK), out=$("#cards"), steps=[];
  out.innerHTML="";
  pos.forEach((p,i)=>{
    const c=deck[i], rev=crypto.getRandomValues(new Uint8Array(1))[0]%4===0; // 25% reversed
    const el=document.createElement("div");el.className="slot";
    el.innerHTML=`<h3>${p}</h3><div class="card ${rev?"rev":""}" style="animation-delay:${i*.25}s"><span class="n">${c.arcana==="Major"?toRoman(c.num):c.suit[0]}</span><b>${c.name}</b><small>${rev?"Reversed":"Upright"}</small></div><p>${rev?c.rev:c.up}</p>`;
    out.append(el);
    steps.push(`${i+1}. ${p}: ${c.name}${rev?" (reversed)":""}`);
  });
  $("#log").textContent=`Deck: ${DECK.length} cards → shuffled (Fisher-Yates) → dealt top ${pos.length}. Each card has a 1 in 4 chance of being reversed.\n`+steps.join("\n");
};
function toRoman(n){return n===0?"0":["","I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI"][n]}
