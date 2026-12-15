// The table: one slot per position in the spread. A slot starts empty (dashed
// outline), receives a face-down card, then flips to show it.
//
// Slot states (CSS classes on .slot):
//   is-empty     no card yet
//   is-next      the slot the next picked card goes to (Shuffle & pick)
//   is-revealed  card turned face up, name and meaning shown

import { later } from "./motion.js";

const FLIP_GAP = 450; // ms between one card turning over and the next

/** Replaces the table's contents with empty slots and returns them. */
export function renderSlots(table, positions) {
  table.replaceChildren();
  return positions.map((position, i) => {
    const slot = document.createElement("div");
    slot.className = "slot is-empty";
    slot.style.setProperty("--i", i); // staggers the deal-in animation
    slot.innerHTML = `
      <h3 class="slot-position"></h3>
      <div class="card">
        <div class="card-inner">
          <div class="card-face card-back"></div>
          <div class="card-face card-front"><img alt=""></div>
        </div>
      </div>
      <div class="slot-text">
        <div class="card-name"></div>
        <span class="orientation"></span>
        <p class="meaning"></p>
      </div>`;
    slot.querySelector(".slot-position").textContent = position;
    table.append(slot);
    return slot;
  });
}

/** Puts a card in a slot, still face down. */
export function fillSlot(slot, card, reversed) {
  slot.classList.remove("is-empty", "is-next");
  slot.querySelector(".card-front").classList.toggle("is-reversed", reversed);
  const img = slot.querySelector("img");
  img.src = card.img;
  img.alt = card.name + (reversed ? ", reversed" : "");
  slot.querySelector(".card-name").textContent = card.name;
  const orientation = slot.querySelector(".orientation");
  orientation.textContent = reversed ? "Reversed" : "Upright";
  orientation.classList.toggle("is-reversed", reversed);
  slot.querySelector(".meaning").textContent = reversed ? card.rev : card.up;
}

/** Turns the cards over one by one after `delay` ms, then calls `done`. */
export function revealAll(slots, delay, done) {
  slots.forEach((slot, i) => later(() => slot.classList.add("is-revealed"), delay + i * FLIP_GAP));
  later(done, delay + slots.length * FLIP_GAP);
}

/** Highlights the slot at `index` as the next one to fill. */
export function markNext(slots, index) {
  slots.forEach((slot, i) => slot.classList.toggle("is-next", i === index));
}
