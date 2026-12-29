export const MIN_PASSPHRASE_LENGTH = 12;

export type PassphraseStrength = "too_short" | "weak" | "fair" | "strong";

// The same visible passphrase can be typed as different code points on iOS and Android.
export function normalizePassphrase(passphrase: string): string {
  return passphrase.normalize("NFC");
}

// A rough hint, not a guarantee: it sees length and repetition, not dictionary words.
export function ratePassphrase(passphrase: string): PassphraseStrength {
  const chars = [...normalizePassphrase(passphrase)];
  if (chars.length < MIN_PASSPHRASE_LENGTH) {
    return "too_short";
  }
  const distinct = new Set(chars.map((char) => char.toLowerCase())).size;
  if (distinct < 6) {
    return "weak";
  }
  if (chars.length >= 20 && distinct >= 10) {
    return "strong";
  }
  return chars.length >= 16 && distinct >= 8 ? "fair" : "weak";
}
