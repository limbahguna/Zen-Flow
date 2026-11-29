import { describe, expect, it } from "vitest";
import { isCrisisMessage } from "./crisis";

describe("curhat crisis detection", () => {
  it("flags clear self-harm and suicide phrasing", () => {
    expect(isCrisisMessage("Aku ingin bunuh diri")).toBe(true);
    expect(isCrisisMessage("pengen mengakhiri hidup")).toBe(true);
    expect(isCrisisMessage("I want to kill myself")).toBe(true);
    expect(isCrisisMessage("thinking about self-harm tonight")).toBe(true);
    expect(isCrisisMessage("I want to die")).toBe(true);
  });

  it("does not flag everyday figurative phrases", () => {
    expect(isCrisisMessage("HP-ku mati gaya")).toBe(false);
    expect(isCrisisMessage("capek banget pengen mati lampu")).toBe(false);
    expect(isCrisisMessage("I'm dead tired after work")).toBe(false);
    expect(isCrisisMessage("That presentation killed it")).toBe(false);
  });

  it("still flags crisis text that also contains a safe phrase", () => {
    expect(isCrisisMessage("mati lampu, tapi aku juga ingin bunuh diri")).toBe(true);
  });
});
