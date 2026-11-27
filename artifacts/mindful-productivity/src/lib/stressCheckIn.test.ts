import { beforeEach, describe, expect, it, vi } from "vitest";

const createAnxietyCheck = vi.fn();
const upsert = vi.fn();
const update = vi.fn();
const insert = vi.fn();
const maybeSingle = vi.fn();

vi.mock("./anxietyChecks", () => ({ createAnxietyCheck: (...args: unknown[]) => createAnxietyCheck(...args) }));
vi.mock("./supabase", () => ({
  default: {
    from: (table: string) => {
      if (table === "user_mood_checkins") return { upsert };
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({ maybeSingle }),
          }),
        }),
        update: (patch: unknown) => {
          update(patch);
          return { eq: () => ({ eq: async () => ({ error: null }) }) };
        },
        insert: async (row: unknown) => {
          insert(row);
          return { error: null };
        },
      };
    },
  },
}));
vi.mock("./moodCheckins", async () => {
  const actual = await vi.importActual<typeof import("./moodCheckins")>("./moodCheckins");
  return {
    ...actual,
    upsertMoodCheckIn: (...args: unknown[]) => upsert(...args),
  };
});

import { saveStressCheckIn } from "./stressCheckIn";

describe("saveStressCheckIn", () => {
  beforeEach(() => {
    createAnxietyCheck.mockReset().mockResolvedValue(undefined);
    upsert.mockReset().mockResolvedValue(undefined);
    update.mockReset();
    insert.mockReset();
    maybeSingle.mockReset();
  });

  it("writes tension and mood and skips sleep when it was not answered", async () => {
    await saveStressCheckIn("user-1", "2026-03-20", { tension: 7, mood: 4 });
    expect(createAnxietyCheck).toHaveBeenCalledWith("user-1", expect.objectContaining({
      intensity: 7,
      breathingOffered: false,
      taskId: null,
    }));
    expect(upsert).toHaveBeenCalledWith("user-1", "2026-03-20", 4, "stress_checkin");
    expect(insert).not.toHaveBeenCalled();
  });

  it("patches sleep quality without replacing energy on an existing row", async () => {
    maybeSingle.mockResolvedValue({
      data: { sleep_quality: 2, energy_level: 5, feeling: "rested", notes: "kept" },
      error: null,
    });
    await saveStressCheckIn("user-1", "2026-03-20", { tension: 3, mood: 8, sleepQuality: 4 });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ sleep_quality: 4 }));
    expect(update.mock.calls[0][0]).not.toHaveProperty("energy_level");
    expect(update.mock.calls[0][0]).not.toHaveProperty("notes");
    expect(insert).not.toHaveBeenCalled();
  });
});
