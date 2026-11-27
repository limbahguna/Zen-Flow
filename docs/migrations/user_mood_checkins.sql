-- Review-only migration. Run manually in the Supabase SQL Editor.
-- Do not execute from application startup.
--
-- public.user_mood_checkins: one mood (journal 2–10 scale) per user per local date.
-- Used by interactive Stress Check and the dashboard mood pill.
-- Does not create journal_entries and must not affect journal streaks.

BEGIN;

CREATE OR REPLACE FUNCTION public.enforce_mood_checkin_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.user_id := auth.uid();
    NEW.created_at := now();
    NEW.updated_at := now();
  ELSE
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.local_date IS DISTINCT FROM OLD.local_date
    THEN
      RAISE EXCEPTION 'Mood check-in ownership cannot be changed';
    END IF;
    NEW.created_at := OLD.created_at;
    NEW.updated_at := now();
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_mood_checkin_owner()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_mood_checkin_owner()
  TO authenticated;

CREATE TABLE IF NOT EXISTS public.user_mood_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  local_date date NOT NULL,
  mood integer NOT NULL CHECK (mood IN (2, 4, 6, 8, 10)),
  source text NOT NULL DEFAULT 'stress_checkin'
    CHECK (source IN ('stress_checkin', 'dashboard_pill', 'daily_plan')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_mood_checkins_user_date_key UNIQUE (user_id, local_date)
);

DROP TRIGGER IF EXISTS user_mood_checkins_enforce_owner
  ON public.user_mood_checkins;
CREATE TRIGGER user_mood_checkins_enforce_owner
BEFORE INSERT OR UPDATE ON public.user_mood_checkins
FOR EACH ROW EXECUTE FUNCTION public.enforce_mood_checkin_owner();

ALTER TABLE public.user_mood_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_mood_checkins FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_mood_checkins FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_mood_checkins TO authenticated;
GRANT ALL ON TABLE public.user_mood_checkins TO service_role;

DROP POLICY IF EXISTS user_mood_checkins_select_own ON public.user_mood_checkins;
CREATE POLICY user_mood_checkins_select_own
  ON public.user_mood_checkins FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS user_mood_checkins_insert_own ON public.user_mood_checkins;
CREATE POLICY user_mood_checkins_insert_own
  ON public.user_mood_checkins FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_mood_checkins_update_own ON public.user_mood_checkins;
CREATE POLICY user_mood_checkins_update_own
  ON public.user_mood_checkins FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_mood_checkins_delete_own ON public.user_mood_checkins;
CREATE POLICY user_mood_checkins_delete_own
  ON public.user_mood_checkins FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

COMMIT;
