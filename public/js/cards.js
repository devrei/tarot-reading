// The 78-card tarot deck and the spreads the page offers.
//
// Each card has an upright meaning (`up`), a reversed meaning (`rev`) and an
// image in public/cards/. Image names follow the Wikimedia Commons scans:
// m0–m21 for the Major Arcana, then Wands01–14, Cups01–14, Swords01–14 and
// Pents01–14 (Ace … King) for the Minor Arcana.

// Major Arcana: [name, upright, reversed], in order from 0 (The Fool).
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
].map(([name, up, rev], i) => ({ name, arcana: "Major", num: i, up, rev, img: `cards/m${i}.jpg` }));

// Minor Arcana meanings are built from two parts: what the suit is about and
// what the rank stands for, e.g. Ace + Cups → "a spark, a fresh start in
// matters of emotion, relationships, intuition".
const SUITS = {
  // suit: [file prefix, what it is about, what it is about when blocked]
  Wands: ["Wands", "passion, energy, ambition", "burnout, scattered energy"],
  Cups: ["Cups", "emotion, relationships, intuition", "emotional blockage, moodiness"],
  Swords: ["Swords", "thought, truth, conflict", "confusion, harsh words, mental fog"],
  Pentacles: ["Pents", "money, work, the material world", "greed, instability, missed opportunity"],
};

const RANKS = [
  ["Ace", "a spark, a fresh start"],
  ["Two", "choice and balance"],
  ["Three", "growth and collaboration"],
  ["Four", "stability and pause"],
  ["Five", "conflict or loss"],
  ["Six", "harmony and progress"],
  ["Seven", "reflection and assessment"],
  ["Eight", "movement and effort"],
  ["Nine", "near fulfilment"],
  ["Ten", "completion and its weight"],
  ["Page", "curiosity and news"],
  ["Knight", "action and pursuit"],
  ["Queen", "nurturing mastery"],
  ["King", "authority and control"],
];

const MINOR = Object.entries(SUITS).flatMap(([suit, [prefix, about, blocked]]) =>
  RANKS.map(([rank, theme], i) => ({
    name: `${rank} of ${suit}`,
    arcana: "Minor",
    suit,
    up: `${theme} in matters of ${about}`,
    rev: `${theme} blocked or inverted: ${blocked}`,
    img: `cards/${prefix}${String(i + 1).padStart(2, "0")}.jpg`,
  }))
);

export const DECK = [...MAJOR, ...MINOR];

// Spread name → the positions dealt, in order.
export const SPREADS = {
  "One card": ["Your answer"],
  "Past · Present · Future": ["Past", "Present", "Future"],
  "Situation · Challenge · Advice": ["Situation", "Challenge", "Advice"],
};
