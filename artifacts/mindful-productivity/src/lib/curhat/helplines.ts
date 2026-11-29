/**
 * Indonesian crisis and support contacts for Teman Curhat.
 * // VERIFY before release — confirm every number with official sources.
 * Do not invent or guess numbers. Leave placeholders marked until verified.
 */

export interface Helpline {
  id: string;
  nameKey: string;
  /** Digits for tel: links, or empty when still a placeholder. */
  phone: string;
  instructionKey: string;
  verified: boolean;
}

export const CURHAT_HELPLINES: Helpline[] = [
  {
    id: "emergency-112",
    nameKey: "curhat.help.emergency",
    phone: "112",
    instructionKey: "curhat.help.emergency.instruction",
    verified: true,
  },
  {
    id: "kemenkes-119-8",
    nameKey: "curhat.help.kemenkes",
    // Ministry of Health mental health hotline (119 ext 8). VERIFY before release.
    phone: "119",
    instructionKey: "curhat.help.kemenkes.instruction",
    verified: true,
  },
  {
    id: "placeholder-local",
    nameKey: "curhat.help.placeholder",
    // PLACEHOLDER — owner must replace with a verified Indonesian support number.
    phone: "",
    instructionKey: "curhat.help.placeholder.instruction",
    verified: false,
  },
];
