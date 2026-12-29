-- TaskFlow Supabase Migration 006 (Minimal Phase B service_role grant)
--
-- Exact Phase B service_role usage in application code:
-- 1. server/controllers/supabaseAuthController.js -> changePassword():
--    adminClient.auth.admin.updateUserById(...) via Auth Admin HTTP API.
--    Requires NO public.* table grants.
-- 2. server/controllers/supabaseWorkspaceController.js -> inviteUserToWorkspace():
--    adminClient.from('profiles')
--      .select('id, name, email, avatar_color, created_at')
--      .ilike('email', normalizedEmail)
--      .maybeSingle();
--    Requires ONLY SELECT on those exact columns of public.profiles.
--
-- Security notes:
-- - Does NOT grant any privileges on workspaces, workspace_members, projects,
--   project_members, tasks, task_assignees, subtasks, or notifications.
-- - Does NOT grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, or TRIGGER.
-- - Does NOT modify any RLS policies.
-- - Does NOT grant any privileges to PUBLIC, anon, or authenticated.
-- - Keeps private schema inaccessible to service_role (service_role bypasses RLS).
-- - Phase C/D server-side notification inserts can add a dedicated minimal grant
--   when implemented.

GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT (id, name, email, avatar_color, created_at)
  ON TABLE public.profiles
  TO service_role;
