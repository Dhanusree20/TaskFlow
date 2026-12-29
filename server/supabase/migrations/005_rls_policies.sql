-- TaskFlow Supabase Migration 005
-- Private non-exposed RLS helper schema, explicit least-privilege SQL grants,
-- Row-Level Security enablement, and tenant-isolated policies.
-- NOTE: File created during Phase 1 planning. Not yet executed against Supabase.

-- ============================================================================
-- 1. Non-Exposed Private Schema & Non-Recursive RLS Helper Functions
--    (Not exposed via PostgREST RPCs because only "public" is exposed by default)
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.is_workspace_member(p_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION private.is_workspace_admin(p_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = (SELECT auth.uid())
      AND wm.role = 'ADMIN'
  );
$$;

CREATE OR REPLACE FUNCTION private.shares_workspace_with(p_other_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members me
    JOIN public.workspace_members other
      ON other.workspace_id = me.workspace_id
    WHERE me.user_id = (SELECT auth.uid())
      AND other.user_id = p_other_user_id
  );
$$;

CREATE OR REPLACE FUNCTION private.is_project_workspace_member(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.projects p
    JOIN public.workspace_members wm
      ON wm.workspace_id = p.workspace_id
    WHERE p.id = p_project_id
      AND wm.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION private.is_project_workspace_admin(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.projects p
    JOIN public.workspace_members wm
      ON wm.workspace_id = p.workspace_id
    WHERE p.id = p_project_id
      AND wm.user_id = (SELECT auth.uid())
      AND wm.role = 'ADMIN'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_task_workspace_member(p_task_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tasks t
    JOIN public.workspace_members wm
      ON wm.workspace_id = t.workspace_id
    WHERE t.id = p_task_id
      AND wm.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION private.is_task_workspace_admin(p_task_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tasks t
    JOIN public.workspace_members wm
      ON wm.workspace_id = t.workspace_id
    WHERE t.id = p_task_id
      AND wm.user_id = (SELECT auth.uid())
      AND wm.role = 'ADMIN'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_task_assignee(p_task_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.task_assignees ta
    WHERE ta.task_id = p_task_id
      AND ta.user_id = (SELECT auth.uid())
  );
$$;

-- Restrict helper execution strictly to authenticated users (required for RLS evaluation)
REVOKE ALL ON FUNCTION private.is_workspace_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_workspace_admin(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.shares_workspace_with(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_project_workspace_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_project_workspace_admin(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_task_workspace_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_task_workspace_admin(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_task_assignee(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.is_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_workspace_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.shares_workspace_with(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_project_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_project_workspace_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_task_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_task_workspace_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_task_assignee(uuid) TO authenticated;

-- ============================================================================
-- 2. Enable RLS & Apply Explicit Least-Privilege Table/Column Grants
--    (Revokes ALL from PUBLIC, anon, authenticated; NEVER grants TRUNCATE)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subtasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.workspaces FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.workspace_members FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.projects FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.project_members FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.tasks FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.task_assignees FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.subtasks FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.notifications FROM PUBLIC, anon, authenticated;

-- Least-privilege grants for authenticated role (RLS further scopes every row)
GRANT SELECT, UPDATE (name, avatar_color)
  ON TABLE public.profiles TO authenticated;

GRANT SELECT,
  INSERT (name, slug, description, owner_id, is_personal),
  UPDATE (name, slug, description, owner_id),
  DELETE
  ON TABLE public.workspaces TO authenticated;

GRANT SELECT,
  INSERT (workspace_id, user_id, role, invited_by),
  UPDATE (role),
  DELETE
  ON TABLE public.workspace_members TO authenticated;

GRANT SELECT,
  INSERT (workspace_id, title, description, manager_id, priority, status, start_date, due_date, created_by),
  UPDATE (title, description, manager_id, priority, status, start_date, due_date),
  DELETE
  ON TABLE public.projects TO authenticated;

GRANT SELECT,
  INSERT (project_id, user_id),
  DELETE
  ON TABLE public.project_members TO authenticated;

GRANT SELECT,
  INSERT (workspace_id, project_id, created_by, title, description, priority, status, start_date, due_date),
  UPDATE (project_id, title, description, priority, status, start_date, due_date),
  DELETE
  ON TABLE public.tasks TO authenticated;

GRANT SELECT,
  INSERT (task_id, user_id),
  DELETE
  ON TABLE public.task_assignees TO authenticated;

GRANT SELECT,
  INSERT (task_id, title, completed),
  UPDATE (task_id, title, completed),
  DELETE
  ON TABLE public.subtasks TO authenticated;

-- Notifications: no INSERT grant for authenticated (created by trusted server logic only)
GRANT SELECT, UPDATE (is_read), DELETE
  ON TABLE public.notifications TO authenticated;

-- ============================================================================
-- 3. RLS Policies (TO authenticated only, referencing private.* helpers)
-- ============================================================================

-- profiles: users can view themselves and coworkers sharing at least one workspace;
--           users may update only their own name/avatar_color (column grant + trigger).
CREATE POLICY profiles_select_self_or_coworker
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()) OR private.shares_workspace_with(id));

CREATE POLICY profiles_update_self
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- workspaces: owner/members read; authenticated users create non-personal workspaces they own;
--             ADMINs update; only owner deletes non-personal workspaces.
CREATE POLICY workspaces_select_member
  ON public.workspaces
  FOR SELECT
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    OR private.is_workspace_member(id)
  );

CREATE POLICY workspaces_insert_owner
  ON public.workspaces
  FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND is_personal = false
  );

CREATE POLICY workspaces_update_admin
  ON public.workspaces
  FOR UPDATE
  TO authenticated
  USING (private.is_workspace_admin(id))
  WITH CHECK (private.is_workspace_admin(id));

CREATE POLICY workspaces_delete_owner
  ON public.workspaces
  FOR DELETE
  TO authenticated
  USING (owner_id = (SELECT auth.uid()) AND is_personal = false);

-- workspace_members: members read directory; ADMINs invite (cannot forge invited_by),
--                    update roles, and remove members (owner/last-ADMIN/manager guarded by trigger).
CREATE POLICY workspace_members_select_member
  ON public.workspace_members
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

CREATE POLICY workspace_members_insert_admin
  ON public.workspace_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_workspace_admin(workspace_id)
    AND (invited_by IS NULL OR invited_by = (SELECT auth.uid()))
  );

CREATE POLICY workspace_members_update_admin
  ON public.workspace_members
  FOR UPDATE
  TO authenticated
  USING (private.is_workspace_admin(workspace_id))
  WITH CHECK (private.is_workspace_admin(workspace_id));

CREATE POLICY workspace_members_delete_admin
  ON public.workspace_members
  FOR DELETE
  TO authenticated
  USING (private.is_workspace_admin(workspace_id));

-- projects: workspace members read; workspace ADMINs create, update, and delete.
CREATE POLICY projects_select_member
  ON public.projects
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

CREATE POLICY projects_insert_admin
  ON public.projects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_workspace_admin(workspace_id)
    AND created_by = (SELECT auth.uid())
  );

CREATE POLICY projects_update_admin
  ON public.projects
  FOR UPDATE
  TO authenticated
  USING (private.is_workspace_admin(workspace_id))
  WITH CHECK (private.is_workspace_admin(workspace_id));

CREATE POLICY projects_delete_admin
  ON public.projects
  FOR DELETE
  TO authenticated
  USING (private.is_workspace_admin(workspace_id));

-- project_members: workspace members read; workspace ADMINs add/remove.
CREATE POLICY project_members_select_member
  ON public.project_members
  FOR SELECT
  TO authenticated
  USING (private.is_project_workspace_member(project_id));

CREATE POLICY project_members_insert_admin
  ON public.project_members
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_project_workspace_admin(project_id));

CREATE POLICY project_members_delete_admin
  ON public.project_members
  FOR DELETE
  TO authenticated
  USING (private.is_project_workspace_admin(project_id));

-- tasks: workspace members read; ADMINs create/edit/delete;
--        assigned USERs may update status only (enforced by trg_tasks_enforce_update_cols).
CREATE POLICY tasks_select_member
  ON public.tasks
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

CREATE POLICY tasks_insert_admin
  ON public.tasks
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_workspace_admin(workspace_id)
    AND created_by = (SELECT auth.uid())
  );

CREATE POLICY tasks_update_admin_or_assignee
  ON public.tasks
  FOR UPDATE
  TO authenticated
  USING (
    private.is_workspace_admin(workspace_id)
    OR (private.is_workspace_member(workspace_id) AND private.is_task_assignee(id))
  )
  WITH CHECK (
    private.is_workspace_admin(workspace_id)
    OR (private.is_workspace_member(workspace_id) AND private.is_task_assignee(id))
  );

CREATE POLICY tasks_delete_admin
  ON public.tasks
  FOR DELETE
  TO authenticated
  USING (private.is_workspace_admin(workspace_id));

-- task_assignees: workspace members read; workspace ADMINs assign/unassign.
CREATE POLICY task_assignees_select_member
  ON public.task_assignees
  FOR SELECT
  TO authenticated
  USING (private.is_task_workspace_member(task_id));

CREATE POLICY task_assignees_insert_admin
  ON public.task_assignees
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_task_workspace_admin(task_id));

CREATE POLICY task_assignees_delete_admin
  ON public.task_assignees
  FOR DELETE
  TO authenticated
  USING (private.is_task_workspace_admin(task_id));

-- subtasks: workspace members read; ADMINs create/rename/delete;
--           assigned USERs may toggle completed only (enforced by trg_subtasks_enforce_update_cols).
CREATE POLICY subtasks_select_member
  ON public.subtasks
  FOR SELECT
  TO authenticated
  USING (private.is_task_workspace_member(task_id));

CREATE POLICY subtasks_insert_admin
  ON public.subtasks
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_task_workspace_admin(task_id));

CREATE POLICY subtasks_update_admin_or_assignee
  ON public.subtasks
  FOR UPDATE
  TO authenticated
  USING (
    private.is_task_workspace_admin(task_id)
    OR (private.is_task_workspace_member(task_id) AND private.is_task_assignee(task_id))
  )
  WITH CHECK (
    private.is_task_workspace_admin(task_id)
    OR (private.is_task_workspace_member(task_id) AND private.is_task_assignee(task_id))
  );

CREATE POLICY subtasks_delete_admin
  ON public.subtasks
  FOR DELETE
  TO authenticated
  USING (private.is_task_workspace_admin(task_id));

-- notifications: strictly recipient-owned within an active workspace membership.
--                No INSERT policy for authenticated/anon (created server-side only).
CREATE POLICY notifications_select_recipient
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (
    recipient_id = (SELECT auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

CREATE POLICY notifications_update_recipient
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (
    recipient_id = (SELECT auth.uid())
    AND private.is_workspace_member(workspace_id)
  )
  WITH CHECK (
    recipient_id = (SELECT auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

CREATE POLICY notifications_delete_recipient
  ON public.notifications
  FOR DELETE
  TO authenticated
  USING (
    recipient_id = (SELECT auth.uid())
    AND private.is_workspace_member(workspace_id)
  );
