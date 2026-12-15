import type { Feeling } from "./anxietyChecks";

/** Local-only storage for guest mode. Nothing here is sent to a server. */
export const GUEST_DATA_KEY = "kindease_guest_data_v1";
export const GUEST_DATA_EVENT = "kindease-guest-data-changed";

export interface GuestCheckin {
  id: string;
  feeling: Feeling;
  intensity: number;
  created_at: string;
}

export interface GuestJournalEntry {
  id: string;
  situation: string;
  thought: string;
  reframe: string;
  created_at: string;
}

export interface GuestTask {
  id: string;
  title: string;
  done: boolean;
  created_at: string;
}

export interface GuestData {
  checkins: GuestCheckin[];
  journal: GuestJournalEntry[];
  tasks: GuestTask[];
}

const EMPTY: GuestData = { checkins: [], journal: [], tasks: [] };

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export function loadGuestData(): GuestData {
  try {
    const raw = localStorage.getItem(GUEST_DATA_KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as Partial<GuestData>;
    return {
      checkins: Array.isArray(parsed.checkins) ? parsed.checkins : [],
      journal: Array.isArray(parsed.journal) ? parsed.journal : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };
  } catch {
    return { ...EMPTY };
  }
}

function save(data: GuestData): GuestData {
  try {
    localStorage.setItem(GUEST_DATA_KEY, JSON.stringify(data));
  } catch {
    // Storage full or unavailable: the entry only lives for this session.
  }
  try {
    window.dispatchEvent(new Event(GUEST_DATA_EVENT));
  } catch {
    // ignore
  }
  return data;
}

export function addGuestCheckin(feeling: Feeling, intensity: number): GuestData {
  const data = loadGuestData();
  const value = Math.max(0, Math.min(10, Math.round(intensity)));
  data.checkins.unshift({ id: newId(), feeling, intensity: value, created_at: new Date().toISOString() });
  return save(data);
}

export function addGuestJournalEntry(input: { situation: string; thought: string; reframe: string }): GuestData {
  const data = loadGuestData();
  data.journal.unshift({
    id: newId(),
    situation: input.situation.trim(),
    thought: input.thought.trim(),
    reframe: input.reframe.trim(),
    created_at: new Date().toISOString(),
  });
  return save(data);
}

export function addGuestTask(title: string): GuestData {
  const data = loadGuestData();
  const clean = title.trim().slice(0, 100);
  if (!clean) return data;
  data.tasks.unshift({ id: newId(), title: clean, done: false, created_at: new Date().toISOString() });
  return save(data);
}

export function toggleGuestTask(id: string): GuestData {
  const data = loadGuestData();
  data.tasks = data.tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
  return save(data);
}

export function deleteGuestTask(id: string): GuestData {
  const data = loadGuestData();
  data.tasks = data.tasks.filter((task) => task.id !== id);
  return save(data);
}

export function countGuestEntries(data: GuestData = loadGuestData()): number {
  return data.checkins.length + data.journal.length + data.tasks.length;
}

export function clearGuestData(): void {
  try {
    localStorage.removeItem(GUEST_DATA_KEY);
  } catch {
    // ignore
  }
  save({ ...EMPTY });
}

/**
 * Copies guest entries into the signed-in account with the regular data layer.
 * Entries that fail stay on the device so nothing is lost.
 */
export async function migrateGuestDataToAccount(userId: string): Promise<{ moved: number; failed: number }> {
  // Loaded on demand so guest mode never pulls the account data layer into the start-up path.
  const [{ createAnxietyCheck }, { createJournalEntry }, { completeTask, createWoopTask }] = await Promise.all([
    import("./anxietyChecks"),
    import("./journal"),
    import("./tasks"),
  ]);
  const data = loadGuestData();
  const left: GuestData = { checkins: [], journal: [], tasks: [] };
  let moved = 0;

  for (const checkin of [...data.checkins].reverse()) {
    try {
      await createAnxietyCheck(userId, {
        taskId: null,
        feeling: checkin.feeling,
        intensity: checkin.intensity,
        breathingOffered: false,
        breathingCompleted: false,
      });
      moved += 1;
    } catch {
      left.checkins.unshift(checkin);
    }
  }

  for (const entry of [...data.journal].reverse()) {
    try {
      await createJournalEntry(userId, {
        taskId: null,
        situation: entry.situation,
        triggerThought: entry.thought,
        evidenceFor: "",
        evidenceAgainst: "",
        reframedThought: entry.reframe,
        moodBefore: 5,
        moodAfter: 5,
      });
      moved += 1;
    } catch {
      left.journal.unshift(entry);
    }
  }

  for (const task of [...data.tasks].reverse()) {
    try {
      const row = await createWoopTask(userId, { wish: task.title, outcome: "", obstacle: "", plan: "" });
      if (task.done) await completeTask(row.id);
      moved += 1;
    } catch {
      left.tasks.unshift(task);
    }
  }

  save(left);
  return { moved, failed: countGuestEntries(left) };
}
