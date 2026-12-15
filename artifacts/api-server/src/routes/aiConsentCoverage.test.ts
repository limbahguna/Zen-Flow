import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * App Review 5.1.1(i) / 5.1.2(i): every server route that can send user data to
 * the third-party AI provider must refuse requests without the X-AI-Consent header.
 * This guards against a new AI route being added without the consent gate.
 */
const routesDir = path.resolve(import.meta.dirname);

function sendsToAiProvider(source: string): boolean {
  return (
    /api\.openai\.com|api\.deepseek\.com/.test(source) ||
    /from\s+["']\.\/aiCoach["']/.test(source) ||
    /callAiProvider|chat\/completions/.test(source)
  );
}

describe("AI consent gate coverage", () => {
  const files = readdirSync(routesDir).filter(
    (name) => name.endsWith(".ts") && !name.endsWith(".test.ts") && name !== "index.ts" && name !== "aiProvider.ts",
  );
  const aiFiles = files.filter((name) => sendsToAiProvider(readFileSync(path.join(routesDir, name), "utf8")));

  it("finds the AI routes", () => {
    expect(aiFiles).toEqual(expect.arrayContaining(["aiCoach.ts", "curhat.ts", "journalSentiment.ts"]));
  });

  it.each(["aiCoach.ts", "curhat.ts", "journalSentiment.ts"])("%s gates every write route on consent", (name) => {
    const source = readFileSync(path.join(routesDir, name), "utf8");
    const handlers = source.match(/router\.(post|put|patch)\([^\n]*/g) ?? [];
    expect(handlers.length).toBeGreaterThan(0);
    for (const line of handlers) expect(line).toContain("requireAiConsent");
  });

  it("every file that talks to the AI provider uses the consent gate", () => {
    for (const name of aiFiles) {
      const source = readFileSync(path.join(routesDir, name), "utf8");
      const handlers = source.match(/router\.(post|put|patch)\([^\n]*/g) ?? [];
      for (const line of handlers) expect(`${name}: ${line}`).toContain("requireAiConsent");
    }
  });
});
