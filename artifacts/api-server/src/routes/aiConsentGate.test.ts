import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

const getUser = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser }, from: vi.fn(), rpc: vi.fn() }),
}));
vi.mock("../lib/logger", () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

const AI_ROUTES = [
  { path: "/api/ai/coach", body: { history: [{ role: "user", content: "hello" }], context: {} } },
  { path: "/api/ai/curhat", body: { message: "hello", history: [] } },
  { path: "/api/ai/journal-sentiment", body: { situation: "a hard day", trigger: "", reframe: "" } },
];

async function buildApp() {
  const [{ default: aiCoach }, { default: curhat }, { default: journalSentiment }, { default: aiProvider }] =
    await Promise.all([
      import("./aiCoach"),
      import("./curhat"),
      import("./journalSentiment"),
      import("./aiProvider"),
    ]);
  const app = express();
  app.use(express.json());
  app.use("/api", aiCoach);
  app.use("/api", curhat);
  app.use("/api", journalSentiment);
  app.use("/api", aiProvider);
  return app;
}

describe("AI consent gate (App Store 5.1.1(i) / 5.1.2(i))", () => {
  let providerFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    process.env.AI_PROVIDER = "openai";
    process.env.AI_PROVIDER_API_KEY = "test-key";
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_ANON_KEY = "anon";
    getUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    providerFetch = vi.fn();
    vi.stubGlobal("fetch", providerFetch);
  });

  for (const route of AI_ROUTES) {
    it(`${route.path} returns 403 ai_consent_required without the consent header and never calls the provider or Supabase`, async () => {
      const app = await buildApp();
      const res = await request(app)
        .post(route.path)
        .set("Authorization", "Bearer valid-token")
        .send(route.body);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("ai_consent_required");
      expect(providerFetch).not.toHaveBeenCalled();
      expect(getUser).not.toHaveBeenCalled();
    });

    it(`${route.path} rejects a zero or malformed consent header`, async () => {
      const app = await buildApp();
      for (const value of ["0", "", "yes", "-1"]) {
        const res = await request(app)
          .post(route.path)
          .set("Authorization", "Bearer valid-token")
          .set("X-AI-Consent", value)
          .send(route.body);
        expect(res.status).toBe(403);
      }
      expect(providerFetch).not.toHaveBeenCalled();
    });

    it(`${route.path} gets past the gate with the consent header`, async () => {
      const app = await buildApp();
      const res = await request(app)
        .post(route.path)
        .set("X-AI-Consent", "1")
        .send(route.body);
      // No Authorization header: the request is now rejected by authentication, not by the consent gate.
      expect(res.status).toBe(401);
    });
  }
});

describe("GET /api/ai/provider", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("names the configured provider and never leaks keys or models", async () => {
    process.env.AI_PROVIDER = "openai";
    process.env.AI_PROVIDER_API_KEY = "secret-test-key";
    process.env.AI_MODEL = "some-model";
    const app = await buildApp();
    const res = await request(app).get("/api/ai/provider");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ provider: "openai", configured: true });
    expect(JSON.stringify(res.body)).not.toContain("secret-test-key");
    expect(JSON.stringify(res.body)).not.toContain("some-model");
    delete process.env.AI_MODEL;
  });

  it("reports deepseek when that is the configured provider", async () => {
    process.env.AI_PROVIDER = "DeepSeek";
    process.env.AI_PROVIDER_API_KEY = "k";
    const app = await buildApp();
    const res = await request(app).get("/api/ai/provider");
    expect(res.body).toEqual({ provider: "deepseek", configured: true });
  });

  it("reports null when the provider is missing or unknown", async () => {
    process.env.AI_PROVIDER = "something-else";
    process.env.AI_PROVIDER_API_KEY = "k";
    const app = await buildApp();
    const res = await request(app).get("/api/ai/provider");
    expect(res.body).toEqual({ provider: null, configured: false });
  });
});
