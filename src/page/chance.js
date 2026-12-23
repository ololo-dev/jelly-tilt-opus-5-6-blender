/** A number from 0 to 1 that looks like chance and is always the same for the same numbers. */
export function chanceAt(...numbers) {
  let mixed = 0x9e3779b9;
  for (const number of numbers) {
    mixed = Math.imul(mixed ^ Math.round(number * 1000), 0x85ebca6b);
    mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
    mixed ^= mixed >>> 16;
  }
  return (mixed >>> 0) / 2 ** 32;
}

/** The same between two values. */
export const between = ([low, high], ...numbers) => low + (high - low) * chanceAt(...numbers);
