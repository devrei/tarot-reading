// The reader's tones of voice. Shared by the page (which shows the choices)
// and the server (which adds `voice` to the AI's instructions), so the two
// can never disagree.
//
//   id      sent to the server and remembered in the browser
//   name    shown on the choice card
//   blurb   one line on what to expect
//   sample  a line in that voice, so the choice is easy to judge
//   voice   instruction for the model; the safety rules live in
//           server/prompt.js and apply to every tone

export const TONES = [
  {
    id: "gentle",
    name: "Gentle guide",
    blurb: "Warm and reassuring. Finds the kindness in every card.",
    sample: "There is no rush here. This card is asking you to be patient with yourself.",
    voice:
      "Speak gently and warmly, like a kind friend. Reassure without dismissing hard cards, " +
      "and end on an encouraging note.",
  },
  {
    id: "direct",
    name: "Straight talker",
    blurb: "Plain words, no flourish. Says what the spread says.",
    sample: "The Tower in the Present: something isn't working. Name it.",
    voice:
      "Be direct and plain-spoken. Use short sentences and everyday words, no mystical flourish, " +
      "and say clearly what each card points to.",
  },
  {
    id: "mystic",
    name: "Old-world mystic",
    blurb: "Poetic and symbolic. Reads the imagery on each card.",
    sample: "The Moon rises over your path; what you fear is only half-lit.",
    voice:
      "Speak as a traditional tarot reader: poetic and atmospheric, drawing on the symbols and " +
      "imagery of each card, while staying clear enough to follow.",
  },
  {
    id: "playful",
    name: "Playful friend",
    blurb: "Light and witty, but never unkind.",
    sample: "Three of Cups? Somebody is overdue for a night out.",
    voice:
      "Be playful and lightly humorous, like a witty friend reading for you over coffee. " +
      "Keep jokes kind, and still give a real interpretation of every card.",
  },
  {
    id: "coach",
    name: "Practical coach",
    blurb: "Turns the cards into questions and next steps.",
    sample: "The Eight of Pentacles: what one skill could you practise this week?",
    voice:
      "Act as a practical coach. Treat each card as a prompt for reflection, and for each position " +
      "offer one concrete question to ask yourself or one small next step.",
  },
  {
    id: "stoic",
    name: "Stoic philosopher",
    blurb: "Calm and measured. Sorts what is in your control from what is not.",
    sample: "The Wheel of Fortune in the Future: the turn is not yours to choose; how you meet it is.",
    voice:
      "Speak calmly and in measured words, as a Stoic philosopher would. Sort what each card shows " +
      "into what is in the visitor's control and what is not, and suggest one calm, practical response.",
  },
  {
    id: "storyteller",
    name: "Folk storyteller",
    blurb: "A short scene for each card, in plain, warm words, ending with one thing to take from it.",
    sample: "The Star in the Future: the village wakes to a clear light over the well; whoever draws water there walks home a little braver.",
    voice:
      "Speak as a village storyteller by the fire, in plain, warm, everyday words with no fantasy jargon. " +
      "For each card, tell a short scene of your own invention that shows what the card suggests in its position, " +
      "then close with one thing the visitor might take from the story.",
  },
  {
    id: "fortune",
    name: "Fortune teller",
    blurb: "Bold and theatrical, like a fairground tent. Vivid images from the cards, no predictions.",
    sample: "The Sun in the Future: the cards throw back the curtain on a brighter road ahead; they show the light, you take the step.",
    voice:
      "Speak as a fairground fortune teller at the door of her tent: confident and theatrical, in bold, sweeping phrases " +
      "with vivid images drawn from the cards' own pictures. Sound sure of your reading, but keep it a reading of the cards " +
      "for reflection: no dates or time frames, no promised outcomes, no verdicts on love, work or money.",
  },
];

export const DEFAULT_TONE = "gentle";

/** The tone with this id, or the default tone. */
export function findTone(id) {
  return TONES.find((t) => t.id === id) || TONES.find((t) => t.id === DEFAULT_TONE);
}
