export const CURHAT_ACTIONS = [
  "breathing",
  "nature_sounds",
  "focus",
  "journal",
  "stress_check",
  "none",
] as const;

export type CurhatAction = (typeof CURHAT_ACTIONS)[number];

export const CURHAT_ACTION_PATH: Record<Exclude<CurhatAction, "none">, string> = {
  breathing: "/dashboard",
  nature_sounds: "/sleep",
  focus: "/focus",
  journal: "/practice?tab=journal",
  stress_check: "/progress",
};

/** Optional side effects when the user taps an action chip. */
export function prepareCurhatAction(action: Exclude<CurhatAction, "none">): void {
  try {
    if (action === "breathing") localStorage.setItem("kindease_open_breathing", "1");
    if (action === "journal") {
      localStorage.setItem("practice_tab", "journal");
      localStorage.setItem("journal_open_new", "1");
    }
    if (action === "stress_check") localStorage.setItem("kindease_open_stress_checkin", "1");
    if (action === "nature_sounds") localStorage.setItem("kindease_open_sleep_sounds", "1");
  } catch {
    // Storage can fail in private mode.
  }
}

const ACTION_RE = /\{\s*"action"\s*:\s*"(breathing|nature_sounds|focus|journal|stress_check|none)"\s*\}/i;
const RISK_RE = /\{\s*"risk"\s*:\s*"(low|high)"\s*\}/i;

export function parseCurhatReply(raw: string): {
  text: string;
  action: CurhatAction | null;
  risk: "low" | "high";
} {
  let text = raw.trim();
  let action: CurhatAction | null = null;
  let risk: "low" | "high" = "low";

  const actionMatch = text.match(ACTION_RE);
  if (actionMatch) {
    action = actionMatch[1].toLowerCase() as CurhatAction;
    if (action === "none") action = null;
    text = text.replace(ACTION_RE, "").trim();
  }
  const riskMatch = text.match(RISK_RE);
  if (riskMatch) {
    risk = riskMatch[1].toLowerCase() as "low" | "high";
    text = text.replace(RISK_RE, "").trim();
  }
  text = text.replace(/\n{3,}/g, "\n\n").trim();
  return { text, action, risk };
}

export function isCurhatAction(value: string): value is Exclude<CurhatAction, "none"> {
  return value !== "none" && (CURHAT_ACTIONS as readonly string[]).includes(value);
}
