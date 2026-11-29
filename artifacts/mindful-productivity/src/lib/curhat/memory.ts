export const CURHAT_MEMORY_MAX = 800;

export function clampMemory(text: string, max = CURHAT_MEMORY_MAX): string {
  const cleaned = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  return cleaned.slice(0, max - 1).trimEnd() + "…";
}
