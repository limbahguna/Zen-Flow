import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

const getUser = vi.fn();
const fromMock = vi.fn();

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getUser },
    from: (...args: unknown[]) => fromMock(...args),
  }),
}));

vi.mock("../lib/logger", () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

describe("POST /api/ai/curhat", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.AI_PROVIDER = "deepseek";
    process.env.AI_PROVIDER_API_KEY = "test-key";
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_ANON_KEY = "anon";
    getUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    fromMock.mockReturnValue({
      select: () => ({ eq: () => ({ eq: () => ({ gte: async () => ({ count: 0, error: null }) }), maybeSingle: async () => ({ data: null }) }) }),
      insert: async () => ({ error: null }),
      update: () => ({ eq: () => ({ eq: async () => ({ error: null }) }) }),
      upsert: async () => ({ error: null }),
    });
    vi.stubGlobal("fetch", vi.fn());
  });

  it("returns the fixed crisis reply without calling the AI provider", async () => {
    const { default: curhatRouter } = await import("./curhat");
    const app = express();
    app.use(express.json());
    app.use("/api", curhatRouter);
    const res = await request(app)
      .post("/api/ai/curhat")
      .set("X-AI-Consent", "1")
      .set("Authorization", "Bearer token")
      .send({ message: "Aku ingin bunuh diri", language: "id", persist: false, history: [] });
    expect(res.status).toBe(200);
    expect(res.body.crisis).toBe(true);
    expect(String(res.body.reply)).toContain("112");
    expect(fetch).not.toHaveBeenCalled();
  });
});
