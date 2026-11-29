/**
 * Keyword / phrase crisis detection for Teman Curhat (id + en).
 * This is a first gate before the AI call. It must err toward caution
 * without trapping everyday figurative phrases.
 */

const PHRASE_PATTERNS: RegExp[] = [
  /\bbunuh\s*diri\b/i,
  /\bingin\s*mati\b/i,
  /\bmau\s*mati\b/i,
  /\bpengen\s*mati\b(?!\s*lampu)/i,
  /\bmengakhiri\s*hidup\b/i,
  /\bmenyakiti\s*diri\b/i,
  /\bakhiri\s*hidup\b/i,
  /\btidak\s*mau\s*hidup\b/i,
  /\bgak\s*mau\s*hidup\b/i,
  /\bself[-\s]?harm\b/i,
  /\bkill\s*myself\b/i,
  /\bend\s*my\s*life\b/i,
  /\bsuicid(e|al)\b/i,
  /\bwant\s*to\s*die\b/i,
  /\bi\s*want\s*to\s*die\b/i,
  /\bhurt\s*myself\b/i,
  /\bcut\s*myself\b/i,
];

/** Everyday phrases that look risky but are not crisis intent. */
const SAFE_EXCEPTIONS: RegExp[] = [
  /\bmati\s*gaya\b/i,
  /\bmati\s*lampu\b/i,
  /\bpengen\s*mati\s*lampu\b/i,
  /\bmati\s*rasa\b/i,
  /\bdead\s*tired\b/i,
  /\bdying\s*of\s*laugh(ter)?\b/i,
  /\bkilled\s*it\b/i,
];

export const CRISIS_FIXED_MESSAGE_ID =
  "Aku dengar kamu sedang sangat berat, dan perasaanmu penting. Aku AI pendamping, bukan pengganti bantuan manusia. Tolong hubungi layanan darurat atau orang yang kamu percaya sekarang. Di Indonesia kamu bisa menelepon 112, atau 119 lalu tekan 8 untuk layanan kesehatan jiwa. Kamu tidak perlu menghadapi ini sendirian.";

export const CRISIS_FIXED_MESSAGE_EN =
  "I hear that things feel very heavy, and what you feel matters. I am an AI companion, not a replacement for human help. Please contact emergency services or someone you trust now. In Indonesia you can call 112, or 119 then press 8 for mental health support. You do not have to face this alone.";

export function isCrisisMessage(text: string): boolean {
  const normalized = text.normalize("NFKC").trim();
  if (!normalized) return false;
  if (SAFE_EXCEPTIONS.some((pattern) => pattern.test(normalized))) {
    // Still scan the rest of the string after removing safe matches.
    const scrubbed = SAFE_EXCEPTIONS.reduce(
      (value, pattern) => value.replace(pattern, " "),
      normalized,
    );
    return PHRASE_PATTERNS.some((pattern) => pattern.test(scrubbed));
  }
  return PHRASE_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function crisisReply(language: string): string {
  return language === "en" ? CRISIS_FIXED_MESSAGE_EN : CRISIS_FIXED_MESSAGE_ID;
}
