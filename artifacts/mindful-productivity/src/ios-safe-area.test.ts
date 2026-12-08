import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function readProjectFile(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

const HEADER_FILES = [
  "src/pages/sleep.tsx",
  "src/pages/coach.tsx",
  "src/pages/curhat.tsx",
  "src/pages/crisis.tsx",
  "src/pages/daily-plan.tsx",
  "src/pages/delete-account.tsx",
  "src/pages/plans.tsx",
  "src/pages/privacy.tsx",
  "src/pages/profile.tsx",
  "src/pages/program-detail.tsx",
  "src/pages/programs.tsx",
  "src/pages/progress.tsx",
  "src/pages/terms.tsx",
  "src/pages/practice.tsx",
  "src/components/JournalEntryForm.tsx",
  "src/components/JournalEntryDetail.tsx",
  "src/components/LessonReader.tsx",
];

describe("iOS safe area", () => {
  it("keeps the viewport cover fit and shared inset utilities", () => {
    const html = readProjectFile("index.html");
    const css = readProjectFile("src/index.css");
    expect(html).toContain("viewport-fit=cover");
    expect(css).toContain(".app-header {");
    expect(css).toContain("padding-top: var(--app-safe-area-top)");
    expect(css).toContain(".safe-top { padding-top: var(--app-safe-area-top); }");
    expect(css).toContain(".safe-bottom { padding-bottom: var(--app-safe-area-bottom); }");
    expect(css).not.toMatch(/html\.capacitor-native\s*\{[^}]*--app-safe-area-/);
    expect(css).not.toMatch(/html\.capacitor-ios\s*\{[^}]*--app-safe-area-/);
    expect(css).toMatch(/padding:\s*0 var\(--app-safe-area-right\)/);
    expect(css).not.toMatch(/padding:\s*var\(--app-safe-area-top\)/);
  });

  it("puts app-header on every page header and overlay header", () => {
    for (const file of HEADER_FILES) {
      const source = readProjectFile(file);
      expect(source, file).toContain("app-header");
      expect(source, file).not.toContain("sticky top-0");
    }
  });

  it("drops the unused pt-safe class and leaves Capacitor margins on Android", () => {
    const movement = readProjectFile("src/components/MovementSession.tsx");
    const config = readProjectFile("capacitor.config.ts");
    expect(movement).not.toContain("pt-safe");
    expect(config).toContain('adjustMarginsForEdgeToEdge: "force"');
    expect(config).not.toContain("contentInset");
  });
});
