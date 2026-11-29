-- KindEase Teman Curhat (AI companion) tables.
-- Review-only migration. Run manually in the Supabase SQL Editor.
-- Do not execute from application startup.
--
-- public.curhat_sessions, curhat_messages, curhat_memory
-- Each user can only access their own rows (RLS + owner triggers).

BEGIN;

CREATE OR REPLACE FUNCTION public.enforce_curhat_session_owner()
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
    NEW.started_at := COALESCE(NEW.started_at, now());
  ELSE
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Curhat session ownership cannot be changed';
    END IF;
    NEW.started_at := OLD.started_at;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_curhat_message_owner()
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
    NEW.created_at := COALESCE(NEW.created_at, now());
  ELSE
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.session_id IS DISTINCT FROM OLD.session_id
    THEN
      RAISE EXCEPTION 'Curhat message ownership cannot be changed';
    END IF;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_curhat_memory_owner()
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
    NEW.updated_at := now();
  ELSE
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Curhat memory ownership cannot be changed';
    END IF;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_curhat_session_owner() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_curhat_message_owner() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_curhat_memory_owner() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_curhat_session_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_curhat_message_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_curhat_memory_owner() TO authenticated;

CREATE TABLE IF NOT EXISTS public.curhat_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  summary text,
  mood_before smallint CHECK (mood_before IS NULL OR mood_before BETWEEN 1 AND 5),
  mood_after smallint CHECK (mood_after IS NULL OR mood_after BETWEEN 1 AND 5),
  crisis_flag boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.curhat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.curhat_sessions (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.curhat_memory (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  memory text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curhat_memory_length CHECK (char_length(memory) <= 800)
);

CREATE INDEX IF NOT EXISTS curhat_sessions_user_started_idx
  ON public.curhat_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS curhat_messages_user_created_idx
  ON public.curhat_messages (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS curhat_messages_session_created_idx
  ON public.curhat_messages (session_id, created_at ASC);

DROP TRIGGER IF EXISTS curhat_sessions_enforce_owner ON public.curhat_sessions;
CREATE TRIGGER curhat_sessions_enforce_owner
BEFORE INSERT OR UPDATE ON public.curhat_sessions
FOR EACH ROW EXECUTE FUNCTION public.enforce_curhat_session_owner();

DROP TRIGGER IF EXISTS curhat_messages_enforce_owner ON public.curhat_messages;
CREATE TRIGGER curhat_messages_enforce_owner
BEFORE INSERT OR UPDATE ON public.curhat_messages
FOR EACH ROW EXECUTE FUNCTION public.enforce_curhat_message_owner();

DROP TRIGGER IF EXISTS curhat_memory_enforce_owner ON public.curhat_memory;
CREATE TRIGGER curhat_memory_enforce_owner
BEFORE INSERT OR UPDATE ON public.curhat_memory
FOR EACH ROW EXECUTE FUNCTION public.enforce_curhat_memory_owner();

ALTER TABLE public.curhat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curhat_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.curhat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curhat_messages FORCE ROW LEVEL SECURITY;
ALTER TABLE public.curhat_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curhat_memory FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.curhat_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.curhat_messages FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.curhat_memory FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curhat_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curhat_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.curhat_memory TO authenticated;
GRANT ALL ON TABLE public.curhat_sessions TO service_role;
GRANT ALL ON TABLE public.curhat_messages TO service_role;
GRANT ALL ON TABLE public.curhat_memory TO service_role;

DROP POLICY IF EXISTS curhat_sessions_select_own ON public.curhat_sessions;
CREATE POLICY curhat_sessions_select_own ON public.curhat_sessions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS curhat_sessions_insert_own ON public.curhat_sessions;
CREATE POLICY curhat_sessions_insert_own ON public.curhat_sessions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS curhat_sessions_update_own ON public.curhat_sessions;
CREATE POLICY curhat_sessions_update_own ON public.curhat_sessions
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS curhat_sessions_delete_own ON public.curhat_sessions;
CREATE POLICY curhat_sessions_delete_own ON public.curhat_sessions
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS curhat_messages_select_own ON public.curhat_messages;
CREATE POLICY curhat_messages_select_own ON public.curhat_messages
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS curhat_messages_insert_own ON public.curhat_messages;
CREATE POLICY curhat_messages_insert_own ON public.curhat_messages
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS curhat_messages_update_own ON public.curhat_messages;
CREATE POLICY curhat_messages_update_own ON public.curhat_messages
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS curhat_messages_delete_own ON public.curhat_messages;
CREATE POLICY curhat_messages_delete_own ON public.curhat_messages
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS curhat_memory_select_own ON public.curhat_memory;
CREATE POLICY curhat_memory_select_own ON public.curhat_memory
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS curhat_memory_insert_own ON public.curhat_memory;
CREATE POLICY curhat_memory_insert_own ON public.curhat_memory
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS curhat_memory_update_own ON public.curhat_memory;
CREATE POLICY curhat_memory_update_own ON public.curhat_memory
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS curhat_memory_delete_own ON public.curhat_memory;
CREATE POLICY curhat_memory_delete_own ON public.curhat_memory
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

COMMIT;
