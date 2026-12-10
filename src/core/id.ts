export const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const PRODUCT_ID_PREFIX = 'PRD-';
export const PRODUCT_ID_LENGTH = 5;
export const PRODUCT_ID_REGEX = /^PRD-[0-9A-HJKMNP-TV-Z]{5}$/;

export type RandomIntFn = (minInclusive: number, maxExclusive: number) => number;

export function generateProductId(randomInt: RandomIntFn): string {
  let suffix = '';
  for (let i = 0; i < PRODUCT_ID_LENGTH; i += 1) {
    const idx = randomInt(0, CROCKFORD_ALPHABET.length);
    suffix += CROCKFORD_ALPHABET[idx];
  }
  return `${PRODUCT_ID_PREFIX}${suffix}`;
}

export function generateUniqueProductId(
  existingIds: ReadonlySet<string>,
  randomInt: RandomIntFn,
  maxAttempts = 128
): string {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = generateProductId(randomInt);
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Failed to generate a unique product ID after ${maxAttempts} attempts.`);
}
