/**
 * Tests for DELETE /api/account
 *
 * Security properties verified:
 *   - No token → 401
 *   - Invalid token → 401
 *   - Request body / query cannot override the authenticated userId
 *   - All deletes target the JWT-derived userId only
 *   - Missing Supabase tables are skipped and deletion continues
 *   - A real Supabase table error → no auth user deletion
 *   - Auth deletion failure after DB deletion → 500 with partial-failure msg
 *   - SUPABASE_SERVICE_ROLE_KEY never appears in log output
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import supertest from "supertest";

const mocks = vi.hoisted(() => {
  process.env.DATABASE_URL ??= "postgresql://zenflow:test@127.0.0.1:5432/zenflow_test";

  const state = {
    authenticatedUserId: "user-jwt-verified",
    tokenIsValid: true,
    adminDeleteShouldFail: false,
    supabaseTableFailOn: null as string | null,
    missingTable: null as null | { table: string; error: { code?: string; message?: string }; status?: number },
    capturedSupabaseDeletes: [] as string[],
    capturedEq: [] as Array<{ table: string; column: string; value: string }>,
    capturedAdminDeleteCalls: [] as string[],
    callOrder: [] as string[],
  };

  const adminDeleteUser = vi.fn(async (uid: string) => {
    state.capturedAdminDeleteCalls.push(uid);
    state.callOrder.push("auth-delete");
    if (state.adminDeleteShouldFail) {
      return { error: { status: 500, message: "Admin error" } };
    }
    return { error: null };
  });

  const supabaseAdminClient = {
    auth: { admin: { deleteUser: adminDeleteUser } },
    from: vi.fn((table: string) => ({
      delete: vi.fn(() => ({
        eq: vi.fn(async (column: string, value: string) => {
          state.capturedSupabaseDeletes.push(table);
          state.capturedEq.push({ table, column, value });
          state.callOrder.push(`supabase-${table}`);
          if (state.missingTable?.table === table) {
            return { data: null, error: state.missingTable.error, status: state.missingTable.status };
          }
          if (state.supabaseTableFailOn === table) {
            return { data: null, error: { code: "23503" }, status: 409 };
          }
          return { data: [], error: null, status: 200 };
        }),
      })),
    })),
  };

  const createClient = vi.fn(() => supabaseAdminClient);

  const requireSupabaseAuth = vi.fn(
    (
      _req: unknown,
      res: {
        status: (n: number) => { json: (o: unknown) => void };
        locals: Record<string, unknown>;
      },
      next: () => void,
    ) => {
      if (!state.tokenIsValid) {
        res.status(401).json({ error: "Invalid or expired token" });
        return;
      }
      res.locals.authenticatedUser = { id: state.authenticatedUserId };
      next();
    },
  );

  const getAuthenticatedUserId = vi.fn(
    (res: { locals: Record<string, unknown> }): string => {
      const userId = (
        res.locals.authenticatedUser as { id?: string } | undefined
      )?.id;
      if (!userId) throw new Error("Missing auth context");
      return userId;
    },
  );

  return {
    state,
    createClient,
    supabaseAdminClient,
    requireSupabaseAuth,
    getAuthenticatedUserId,
  };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: mocks.createClient,
}));

vi.mock("../middlewares/supabaseAuth", () => ({
  requireSupabaseAuth: mocks.requireSupabaseAuth,
  getAuthenticatedUserId: mocks.getAuthenticatedUserId,
}));

import app from "../app";
import { logger } from "../lib/logger";
import { isMissingTableError } from "./account";
import type { Logger } from "pino";

let infoSpy: ReturnType<typeof vi.spyOn>;
let errorSpy: ReturnType<typeof vi.spyOn>;

const SERVICE_ROLE_KEY_VALUE = "test-service-role-key-secret-value";

const REQUIRED_SUPABASE_TABLES = [
  "user_daily_activity",
  "user_daily_plans",
  "user_program_enrollments",
  "user_wellness_preferences",
  "user_stress_estimates",
  "user_mood_checkins",
  "curhat_messages",
  "curhat_sessions",
  "curhat_memory",
  "lesson_progress",
  "journal_entries",
  "fear_settings",
  "anxiety_checks",
  "daily_metrics",
  "ai_content_reports",
  "sleep_routine_sessions",
  "sleep_journal_entries",
  "sleep_check_ins",
  "intentions",
  "tasks",
  "profiles",
] as const;

beforeEach(() => {
  process.env.SUPABASE_URL = "https://test.supabase.co";
  process.env.SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE_ROLE_KEY_VALUE;

  mocks.state.tokenIsValid = true;
  mocks.state.adminDeleteShouldFail = false;
  mocks.state.supabaseTableFailOn = null;
  mocks.state.missingTable = null;
  mocks.state.capturedSupabaseDeletes = [];
  mocks.state.capturedEq = [];
  mocks.state.capturedAdminDeleteCalls = [];
  mocks.state.callOrder = [];

  vi.clearAllMocks();

  mocks.requireSupabaseAuth.mockImplementation(
    (
      _req: unknown,
      res: {
        status: (n: number) => { json: (o: unknown) => void };
        locals: Record<string, unknown>;
      },
      next: () => void,
    ) => {
      if (!mocks.state.tokenIsValid) {
        res.status(401).json({ error: "Invalid or expired token" });
        return;
      }
      res.locals.authenticatedUser = { id: mocks.state.authenticatedUserId };
      next();
    },
  );

  mocks.getAuthenticatedUserId.mockImplementation(
    (res: { locals: Record<string, unknown> }): string => {
      const userId = (
        res.locals.authenticatedUser as { id?: string } | undefined
      )?.id;
      if (!userId) throw new Error("Missing auth context");
      return userId;
    },
  );

  mocks.supabaseAdminClient.auth.admin.deleteUser.mockImplementation(
    async (uid: string) => {
      mocks.state.capturedAdminDeleteCalls.push(uid);
      mocks.state.callOrder.push("auth-delete");
      if (mocks.state.adminDeleteShouldFail) {
        return { error: { status: 500, message: "Admin error" } };
      }
      return { error: null };
    },
  );

  mocks.supabaseAdminClient.from.mockImplementation((table: string) => ({
    delete: vi.fn(() => ({
      eq: vi.fn(async (column: string, value: string) => {
        mocks.state.capturedSupabaseDeletes.push(table);
        mocks.state.capturedEq.push({ table, column, value });
        mocks.state.callOrder.push(`supabase-${table}`);
        if (mocks.state.missingTable?.table === table) {
          return {
            data: null,
            error: mocks.state.missingTable.error,
            status: mocks.state.missingTable.status,
          };
        }
        if (mocks.state.supabaseTableFailOn === table) {
          return { data: null, error: { code: "23503" }, status: 409 };
        }
        return { data: [], error: null, status: 200 };
      }),
    })),
  }));

  infoSpy = vi.spyOn(logger as unknown as Logger, "info");
  errorSpy = vi.spyOn(logger as unknown as Logger, "error");
});

afterEach(() => {
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe("isMissingTableError", () => {
  it("recognises a missing PostgREST table, undefined_table, and a 404 schema-cache message", () => {
    expect(isMissingTableError({ code: "PGRST205", message: "missing" }, 404)).toBe(true);
    expect(isMissingTableError({ code: "42P01" }, 404)).toBe(true);
    expect(isMissingTableError({ message: "Could not find the table 'public.user_stress_estimates' in the schema cache" }, 404)).toBe(true);
    expect(isMissingTableError({ code: "42501" }, 403)).toBe(false);
    expect(isMissingTableError({ message: "network down" }, 0)).toBe(false);
  });
});

describe("DELETE /api/account — authentication", () => {
  it("returns 401 when no Authorization header is provided", async () => {
    mocks.state.tokenIsValid = false;
    const res = await supertest(app).delete("/api/account");
    expect(res.status).toBe(401);
  });

  it("returns 401 when the JWT is invalid or expired", async () => {
    mocks.state.tokenIsValid = false;
    const res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer bad.token.here");
    expect(res.status).toBe(401);
  });
});

describe("DELETE /api/account — identity isolation", () => {
  it("ignores userId in the request body — uses only the JWT-derived userId", async () => {
    const attackerSuppliedId = "attacker-chosen-id";
    const res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token")
      .send({ userId: attackerSuppliedId });

    expect(res.status).toBe(204);
    expect(mocks.state.capturedAdminDeleteCalls).toContain(mocks.state.authenticatedUserId);
    expect(mocks.state.capturedAdminDeleteCalls).not.toContain(attackerSuppliedId);
    for (const call of mocks.state.capturedEq) {
      expect(call.value).toBe(mocks.state.authenticatedUserId);
    }
  });

  it("ignores userId in the query string — uses only the JWT-derived userId", async () => {
    const attackerSuppliedId = "query-attacker-id";
    const res = await supertest(app)
      .delete(`/api/account?userId=${attackerSuppliedId}`)
      .set("Authorization", "Bearer valid-token");

    expect(res.status).toBe(204);
    expect(mocks.state.capturedAdminDeleteCalls).toContain(mocks.state.authenticatedUserId);
    expect(mocks.state.capturedAdminDeleteCalls).not.toContain(attackerSuppliedId);
  });
});

describe("DELETE /api/account — all user data tables deleted", () => {
  it("deletes all required Supabase tables via the Admin client", async () => {
    const res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");

    expect(res.status).toBe(204);
    for (const table of REQUIRED_SUPABASE_TABLES) {
      expect(mocks.state.capturedSupabaseDeletes).toContain(table);
    }
  });

  it("filters profiles on id and every other table on user_id", async () => {
    await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");

    for (const call of mocks.state.capturedEq) {
      expect(call.value).toBe(mocks.state.authenticatedUserId);
      expect(call.column).toBe(call.table === "profiles" ? "id" : "user_id");
    }
  });
});

describe("DELETE /api/account — missing tables are skipped", () => {
  it("skips PGRST205 and still deletes the auth user", async () => {
    mocks.state.missingTable = {
      table: "user_stress_estimates",
      error: {
        code: "PGRST205",
        message: "Could not find the table 'public.user_stress_estimates' in the schema cache",
      },
      status: 404,
    };

    const res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");

    expect(res.status).toBe(204);
    expect(mocks.state.capturedSupabaseDeletes).toEqual([...REQUIRED_SUPABASE_TABLES]);
    expect(mocks.state.capturedAdminDeleteCalls).toEqual([mocks.state.authenticatedUserId]);
  });

  it("skips 42P01 and a 404 schema-cache message", async () => {
    mocks.state.missingTable = {
      table: "user_stress_estimates",
      error: { code: "42P01" },
      status: 404,
    };
    let res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");
    expect(res.status).toBe(204);
    expect(mocks.state.capturedAdminDeleteCalls).toHaveLength(1);

    mocks.state.missingTable = {
      table: "user_stress_estimates",
      error: { message: "Could not find the table 'public.user_stress_estimates' in the schema cache" },
      status: 404,
    };
    mocks.state.capturedAdminDeleteCalls = [];
    mocks.state.capturedSupabaseDeletes = [];
    res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");
    expect(res.status).toBe(204);
    expect(mocks.state.capturedAdminDeleteCalls).toHaveLength(1);
  });
});

describe("DELETE /api/account — Supabase table failure does not delete auth user", () => {
  it("returns 500 and does NOT call deleteUser when a Supabase table delete fails", async () => {
    mocks.state.supabaseTableFailOn = "journal_entries";

    const res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Account deletion failed" });
    expect(mocks.state.capturedAdminDeleteCalls).toHaveLength(0);
  });
});

describe("DELETE /api/account — success path", () => {
  it("deletes wellness rows, curhat messages, then the auth user last", async () => {
    const res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");

    expect(res.status).toBe(204);
    const order = mocks.state.callOrder;
    const at = (name: string) => order.indexOf(name);
    expect(at("supabase-user_daily_activity")).toBeLessThan(at("supabase-user_daily_plans"));
    expect(at("supabase-user_daily_plans")).toBeLessThan(at("supabase-user_program_enrollments"));
    expect(at("supabase-user_program_enrollments")).toBeLessThan(at("supabase-user_wellness_preferences"));
    expect(at("supabase-curhat_messages")).toBeLessThan(at("supabase-curhat_sessions"));
    expect(at("auth-delete")).toBe(order.length - 1);
  });

  it("returns 500 when auth deletion fails after DB deletion succeeds", async () => {
    mocks.supabaseAdminClient.auth.admin.deleteUser.mockImplementation(
      async (uid: string) => {
        mocks.state.capturedAdminDeleteCalls.push(uid);
        return { error: { status: 500, message: "Admin error" } };
      },
    );

    const res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");

    expect(res.status).toBe(500);
    expect(mocks.state.capturedAdminDeleteCalls).toHaveLength(1);
  });
});

describe("DELETE /api/account — service role key not configured", () => {
  it("returns 503 and touches no data when SUPABASE_SERVICE_ROLE_KEY is absent", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const res = await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");

    expect(res.status).toBe(503);
    expect(mocks.state.capturedSupabaseDeletes).toHaveLength(0);
    expect(mocks.state.capturedAdminDeleteCalls).toHaveLength(0);
  });
});

describe("DELETE /api/account — sensitive data not in logs", () => {
  it("service-role key never appears in any log argument", async () => {
    await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");

    const allLogArgs = [
      ...infoSpy.mock.calls.flat(),
      ...errorSpy.mock.calls.flat(),
    ]
      .map((a) => JSON.stringify(a))
      .join(" ");

    expect(allLogArgs).not.toContain(SERVICE_ROLE_KEY_VALUE);
  });

  it("user ID does not appear in log message strings (2nd pino arg)", async () => {
    await supertest(app)
      .delete("/api/account")
      .set("Authorization", "Bearer valid-token");

    const msgStrings = [
      ...infoSpy.mock.calls.map((c) => String(c[1] ?? "")),
      ...errorSpy.mock.calls.map((c) => String(c[1] ?? "")),
    ].join(" ");

    expect(msgStrings).not.toContain(mocks.state.authenticatedUserId);
  });
});
