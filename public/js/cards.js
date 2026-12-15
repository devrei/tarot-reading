const MAJOR = [
["The Fool","new beginnings, spontaneity, a leap of faith","recklessness, naivety, poor risk judgment"],
["The Magician","willpower, skill, turning ideas into action","manipulation, untapped talent, trickery"],
["The High Priestess","intuition, mystery, inner knowledge","secrets, ignoring your instincts"],
["The Empress","abundance, nurturing, creativity","dependence, creative block, smothering"],
["The Emperor","structure, authority, stability","rigidity, domination, lack of discipline"],
["The Hierophant","tradition, shared beliefs, mentorship","rebellion, breaking convention"],
["The Lovers","love, harmony, important choices","disharmony, misaligned values"],
["The Chariot","determination, control, victory","lack of direction, aggression"],
["Strength","courage, patience, quiet confidence","self-doubt, raw emotion, weakness"],
["The Hermit","solitude, reflection, seeking truth","isolation, loneliness, withdrawal"],
["Wheel of Fortune","cycles, luck, turning points","bad luck, resisting change"],
["Justice","fairness, truth, cause and effect","unfairness, dishonesty, avoiding accountability"],
["The Hanged Man","pause, surrender, a new perspective","stalling, needless sacrifice"],
["Death","endings, transformation, transition","resisting change, stagnation"],
["Temperance","balance, moderation, patience","excess, imbalance, impatience"],
["The Devil","attachment, temptation, shadow self","release, breaking free, reclaiming power"],
["The Tower","sudden upheaval, revelation, collapse of the false","avoiding disaster, fear of change"],
["The Star","hope, renewal, serenity","discouragement, lost faith"],
["The Moon","illusion, intuition, the subconscious","confusion lifting, repressed fear surfacing"],
["The Sun","joy, success, vitality","temporary sadness, overly optimistic"],
["Judgement","reflection, reckoning, a calling","self-doubt, ignoring the call"],
["The World","completion, integration, achievement","unfinished business, shortcuts"]
].map((c,i)=>({name:c[0],arcana:"Major",up:c[1],rev:c[2],num:i,img:`cards/m${i}.jpg`}));

const SUITS = {
 Wands:["fire","passion, energy, ambition","burnout, scattered energy"],
 Cups:["water","emotion, relationships, intuition","emotional blockage, moodiness"],
 Swords:["air","thought, truth, conflict","confusion, harsh words, mental fog"],
 Pentacles:["earth","money, work, the material world","greed, instability, missed opportunity"]
};
const RANKS = ["Ace","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Page","Knight","Queen","King"];
const RANKM = ["a spark, a fresh start","choice and balance","growth and collaboration","stability and pause","conflict or loss","harmony and progress","reflection and assessment","movement and effort","near fulfilment","completion and its weight","curiosity and news","action and pursuit","nurturing mastery","authority and control"];
const MINOR = [];
for (const [s,[el,t,r]] of Object.entries(SUITS))
  RANKS.forEach((rk,i)=>MINOR.push({img:`cards/${s==="Pentacles"?"Pents":s}${String(i+1).padStart(2,"0")}.jpg`,name:`${rk} of ${s}`,arcana:"Minor",suit:s,
    up:`${RANKM[i]} in matters of ${t}`,
    rev:`${RANKM[i]} blocked or inverted: ${r}`}));
const DECK = [...MAJOR,...MINOR];
const SPREADS = {
 "One card":["Your answer"],
 "Past · Present · Future":["Past","Present","Future"],
 "Situation · Challenge · Advice":["Situation","Challenge","Advice"]
};
