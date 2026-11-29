-- Read-only inspection for KindEase Teman Curhat tables.
-- Safe to run after curhat.sql. No mutations.

SELECT c.table_name, c.column_name, c.data_type, c.is_nullable
FROM information_schema.columns AS c
WHERE c.table_schema = 'public'
  AND c.table_name IN ('curhat_sessions', 'curhat_messages', 'curhat_memory')
ORDER BY c.table_name, c.ordinal_position;

SELECT t.relname AS table_name, pol.polname, pol.polcmd
FROM pg_policy AS pol
JOIN pg_class AS t ON t.oid = pol.polrelid
JOIN pg_namespace AS n ON n.oid = t.relnamespace
WHERE n.nspname = 'public'
  AND t.relname IN ('curhat_sessions', 'curhat_messages', 'curhat_memory')
ORDER BY t.relname, pol.polname;
