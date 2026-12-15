// Randomness for the draw. Uses the cryptographic random source
// (crypto.getRandomValues) rather than Math.random.

/** A random whole number from 0 up to (but not including) `n`. */
export function randomInt(n) {
  // Rejection sampling: throw away the top values that would make some
  // results slightly more likely than others (modulo bias).
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % n;
}

/** A shuffled copy of `items` (Fisher–Yates). The original is not changed. */
export function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Chance that a drawn card comes out reversed. */
export const REVERSED_CHANCE = 1 / 4;

export const isReversed = () => randomInt(4) === 0;
