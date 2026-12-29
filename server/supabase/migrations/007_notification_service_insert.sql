-- TaskFlow Supabase Migration 007 (Minimal Phase D service_role notification insert)
--
-- Purpose:
-- Migration 005 intentionally denies INSERT on public.notifications to the
-- authenticated role so users cannot forge notifications for other members.
-- Server-side TaskFlow event handlers (task assignment, task status/completion,
-- and approaching-deadline notifications) insert rows through the isolated
-- server-only service_role client.
--
-- Exact operations performed by service_role in Phase D:
-- - server/services/supabaseNotificationService.js -> createNotificationSafe():
--   adminClient.from('notifications').insert({ ... }) (NO .select(), NO update/delete).
-- - Duplicate deadline_key detection relies on PostgreSQL unique error 23505
--   from idx_notifications_deadline_key_unique (requires no SELECT grant).
-- - All notification reads, unread counts, mark-as-read, mark-all-read, and
--   deletes run through the user-scoped req.supabase client under RLS.
--
-- Security notes:
-- - Does NOT grant SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, or TRIGGER.
-- - Does NOT modify any RLS policies or authenticated/anon/PUBLIC grants.
-- - Does NOT grant any privileges on any other table.
-- - Preserves column-level least privilege by excluding id, is_read, and created_at.

GRANT INSERT (
  workspace_id,
  recipient_id,
  actor_id,
  type,
  title,
  message,
  related_task_id,
  related_project_id,
  deadline_key
)
  ON TABLE public.notifications
  TO service_role;
