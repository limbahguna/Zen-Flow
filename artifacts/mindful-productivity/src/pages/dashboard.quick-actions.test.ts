import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@/lib/translations";

function readProjectFile(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

function quickActionsBlock(): string {
  const source = readProjectFile("src/pages/dashboard.tsx");
  const start = source.indexOf("Quick actions");
  const end = source.indexOf("]).map((q, i)", start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("dashboard quick actions", () => {
  it("keeps the three shortcuts and a link to every practice", () => {
    const block = quickActionsBlock();
    expect(block).toContain("quick-focus");
    expect(block).toContain("quick-breathe");
    expect(block).toContain("quick-move");
    expect(block).toContain("quick-see-all-practices");
    expect(block).not.toContain("quick-curhat");
    expect(block).not.toContain("quick-journal");
    expect(block).not.toContain("quick-learn");
    expect(block).not.toContain("quick-sleep");
  });

  it("translates the practices link in every launch language", () => {
    for (const language of ["en", "id", "ja", "ar"] as const) {
      expect(t(language, "dashboard.quickActions.seeAllPractices").trim().length).toBeGreaterThan(0);
    }
  });
});
