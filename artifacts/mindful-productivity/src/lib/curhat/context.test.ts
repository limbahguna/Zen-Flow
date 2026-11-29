import { describe, expect, it } from "vitest";
import { buildCurhatSnapshot, historyCap } from "./context";
import { clampMemory, CURHAT_MEMORY_MAX } from "./memory";
import { parseCurhatReply } from "./actions";

describe("curhat context and parsers", () => {
  it("builds a compact snapshot without secrets", () => {
    const snap = buildCurhatSnapshot({
      language: "id",
      stressLevel: "elevated",
      stressScore: 62,
      stressFactors: ["sleep", "mood", "anxiety", "extra"],
      moods: [
        { localDate: "2026-03-01", mood: 4 },
        { localDate: "2026-03-02", mood: 6 },
      ],
      journalTone: 55,
      memory: "Often tired after work. Breathing helped.",
    });
    expect(snap).toContain("stress=elevated");
    expect(snap).toContain("factors=sleep,mood,anxiety");
    expect(snap).not.toContain("extra");
    expect(buildCurhatSnapshot({
      language: "id",
      memory: "token=sk-secret bearer abc password=x",
    })).not.toMatch(/sk-secret|password=x/i);
  });

  it("caps history and memory length", () => {
    expect(historyCap([1, 2, 3, 4, 5], 3)).toEqual([3, 4, 5]);
    const long = "a".repeat(CURHAT_MEMORY_MAX + 40);
    expect(clampMemory(long).length).toBeLessThanOrEqual(CURHAT_MEMORY_MAX);
  });

  it("parses action and risk JSON lines from a reply", () => {
    const parsed = parseCurhatReply(`Aku dengar ya.\n\n{"action":"breathing"}\n{"risk":"low"}`);
    expect(parsed.action).toBe("breathing");
    expect(parsed.risk).toBe("low");
    expect(parsed.text).toContain("Aku dengar");
    expect(parsed.text).not.toContain("action");
  });
});
