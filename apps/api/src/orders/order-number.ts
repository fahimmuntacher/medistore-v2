import { randomInt } from "node:crypto";

// Crockford base32 without the look-alikes (I, L, O, U), so numbers read well over the phone.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const dhakaDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  year: "2-digit",
  month: "2-digit",
  day: "2-digit",
});

/** e.g. MS-261014-7KQ2M: the Dhaka calendar date plus five random characters. */
export function newOrderNumber(now = new Date()): string {
  const parts = Object.fromEntries(dhakaDate.formatToParts(now).map((p) => [p.type, p.value]));
  let suffix = "";
  for (let i = 0; i < 5; i++) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `MS-${parts.year}${parts.month}${parts.day}-${suffix}`;
}
