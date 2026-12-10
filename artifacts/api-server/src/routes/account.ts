import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import {
  getAuthenticatedUserId,
  requireSupabaseAuth,
} from "../middlewares/supabaseAuth";
import { logger } from "../lib/logger";

const router = Router();

router.use("/account", requireSupabaseAuth);

/**
 * DELETE /account
 *
 * Permanently deletes all data for the authenticated user and removes their
 * Supabase Auth record. The user ID is taken exclusively from the verified
 * JWT — never from the request body or query string.
 *
 * Deletion order:
 *   Step 1 — Supabase PostgreSQL (Admin client, FK-safe order)
 *     Dependents are deleted before parents. A missing table is skipped.
 *     coach_usage and user_entitlements cascade when auth.users is deleted.
 *
 *   Step 2 — Delete auth.users (Supabase Admin API)
 *     Triggers coach_usage and user_entitlements ON DELETE CASCADE.
 *
 * Failure contract:
 *   If Step 1 hits a real error → abort; auth record preserved.
 *   If Step 2 fails → partial failure logged for manual cleanup; 500 returned.
 *
 * Logging contract:
 *   Only stage, status, table name, and safe error codes (HTTP status or
 *   error class name) are logged. User ID, email, JWT, request body, and
 *   credential values are never logged.
 */
export function isMissingTableError(
  error: { code?: string | null; message?: string | null } | null | undefined,
  status?: number,
): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  if (code === "PGRST205" || code === "42P01") return true;
  return status === 404 && /could not find the table/i.test(error.message ?? "");
}

const supabaseTables = [
  { table: "user_daily_activity", column: "user_id" },
  { table: "user_daily_plans", column: "user_id" },
  { table: "user_program_enrollments", column: "user_id" },
  { table: "user_wellness_preferences", column: "user_id" },
  { table: "user_stress_estimates", column: "user_id" },
  { table: "user_mood_checkins", column: "user_id" },
  { table: "curhat_messages", column: "user_id" },
  { table: "curhat_sessions", column: "user_id" },
  { table: "curhat_memory", column: "user_id" },
  { table: "lesson_progress", column: "user_id" },
  { table: "journal_entries", column: "user_id" },
  { table: "fear_settings", column: "user_id" },
  { table: "anxiety_checks", column: "user_id" },
  { table: "daily_metrics", column: "user_id" },
  { table: "ai_content_reports", column: "user_id" },
  { table: "sleep_routine_sessions", column: "user_id" },
  { table: "sleep_journal_entries", column: "user_id" },
  { table: "sleep_check_ins", column: "user_id" },
  { table: "intentions", column: "user_id" },
  { table: "tasks", column: "user_id" },
  { table: "profiles", column: "id" },
] as const;

router.delete("/account", async (_req, res) => {
  const userId = getAuthenticatedUserId(res);

  const supabaseUrl = process.env.SUPABASE_URL ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

  if (!supabaseUrl || !serviceRoleKey) {
    logger.error(
      { stage: "account-delete", status: "misconfigured" },
      "SUPABASE_SERVICE_ROLE_KEY is not configured",
    );
    res.status(503).json({ error: "Account deletion is not available" });
    return;
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  for (const { table, column } of supabaseTables) {
    const { error, status } = await supabaseAdmin
      .from(table)
      .delete()
      .eq(column, userId);

    if (!error) continue;

    if (isMissingTableError(error, status)) {
      logger.warn(
        {
          stage: "account-delete-supabase-db",
          table,
          errorCode: error.code ?? status,
          status: "skipped-missing-table",
        },
        "Supabase table not found; skipping",
      );
      continue;
    }

    logger.error(
      { stage: "account-delete-supabase-db", table, errorCode: error.code ?? status ?? "unknown" },
      "Supabase table deletion failed; auth record preserved",
    );
    res.status(500).json({ error: "Account deletion failed" });
    return;
  }

  logger.info(
    { stage: "account-delete-supabase-db", status: "success" },
    "Supabase PostgreSQL data deleted",
  );

  try {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (error) {
      const errorCode = error.code ?? error.status ?? "unknown";
      logger.error(
        { stage: "account-delete-auth", errorCode },
        "Auth deletion failed after DB deletion — manual cleanup needed",
      );
      res.status(500).json({
        error:
          "Partial failure: data deleted but authentication record could not be removed. Contact support.",
      });
      return;
    }
  } catch (err) {
    const errorCode = err instanceof Error ? err.constructor.name : "UnknownError";
    logger.error(
      { stage: "account-delete-auth", errorCode },
      "Auth deletion threw after DB deletion — manual cleanup needed",
    );
    res.status(500).json({ error: "Account deletion partial failure" });
    return;
  }

  logger.info(
    { stage: "account-delete", status: "complete" },
    "Account and all associated data deleted",
  );
  res.status(204).send();
});

export default router;
