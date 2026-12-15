import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addGuestCheckin,
  addGuestJournalEntry,
  addGuestTask,
  clearGuestData,
  countGuestEntries,
  deleteGuestTask,
  loadGuestData,
  migrateGuestDataToAccount,
  toggleGuestTask,
} from "./guestStore";
import { disableGuestMode, enableGuestMode, isGuestModeEnabled } from "./guestMode";

const db = vi.hoisted(() => ({
  createAnxietyCheck: vi.fn(async () => ({ id: "a" })),
  createJournalEntry: vi.fn(async () => ({ id: "j" })),
  createWoopTask: vi.fn(async () => ({ id: "t1" })),
  completeTask: vi.fn(async () => undefined),
}));

vi.mock("./anxietyChecks", () => ({ createAnxietyCheck: db.createAnxietyCheck }));
vi.mock("./journal", () => ({ createJournalEntry: db.createJournalEntry }));
vi.mock("./tasks", () => ({ createWoopTask: db.createWoopTask, completeTask: db.completeTask }));

beforeEach(() => {
  localStorage.clear();
  clearGuestData();
  Object.values(db).forEach((fn) => fn.mockClear());
});

describe("guest mode storage (5.1.1(v))", () => {
  it("toggles guest mode", () => {
    expect(isGuestModeEnabled()).toBe(false);
    enableGuestMode();
    expect(isGuestModeEnabled()).toBe(true);
    disableGuestMode();
    expect(isGuestModeEnabled()).toBe(false);
  });

  it("keeps check-ins, journal entries and tasks on the device", () => {
    addGuestCheckin("anxious", 7);
    addGuestJournalEntry({ situation: "Exam", thought: "I will fail", reframe: "I prepared" });
    addGuestTask("  Drink water  ");
    addGuestTask("   ");
    const data = loadGuestData();
    expect(data.checkins[0]).toMatchObject({ feeling: "anxious", intensity: 7 });
    expect(data.journal[0]).toMatchObject({ situation: "Exam", reframe: "I prepared" });
    expect(data.tasks).toHaveLength(1);
    expect(data.tasks[0].title).toBe("Drink water");
    toggleGuestTask(data.tasks[0].id);
    expect(loadGuestData().tasks[0].done).toBe(true);
    deleteGuestTask(data.tasks[0].id);
    expect(countGuestEntries()).toBe(2);
    expect(JSON.parse(localStorage.getItem("kindease_guest_data_v1") ?? "{}").checkins).toHaveLength(1);
  });

  it("clamps the intensity to 0-10", () => {
    addGuestCheckin("calm", 42);
    expect(loadGuestData().checkins[0].intensity).toBe(10);
  });

  it("moves guest entries into the account and keeps the ones that fail", async () => {
    addGuestCheckin("calm", 3);
    addGuestJournalEntry({ situation: "s", thought: "t", reframe: "r" });
    addGuestTask("Done task");
    toggleGuestTask(loadGuestData().tasks[0].id);
    addGuestTask("Fails");
    db.createWoopTask.mockImplementation(async (_userId: string, input: { wish: string }) => {
      if (input.wish === "Fails") throw new Error("offline");
      return { id: "t1" };
    });

    expect(countGuestEntries()).toBe(4);
    const result = await migrateGuestDataToAccount("user-1");

    expect(result).toEqual({ moved: 3, failed: 1 });
    expect(db.createAnxietyCheck).toHaveBeenCalledWith("user-1", expect.objectContaining({ feeling: "calm", intensity: 3 }));
    expect(db.createJournalEntry).toHaveBeenCalledWith("user-1", expect.objectContaining({ situation: "s", reframedThought: "r" }));
    expect(db.completeTask).toHaveBeenCalledWith("t1");
    expect(loadGuestData().tasks.map((task) => task.title)).toEqual(["Fails"]);
  });
});
