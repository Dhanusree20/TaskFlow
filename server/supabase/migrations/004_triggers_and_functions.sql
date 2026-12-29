-- TaskFlow Supabase Migration 004
-- Triggers and database functions for timestamps, auth onboarding,
-- concurrency-safe workspace ownership/last-ADMIN safeguards, immutable column locks,
-- and column-level write guards.
-- NOTE: File created during Phase 1 planning. Not yet executed against Supabase.
-- All SECURITY DEFINER functions use an empty fixed search_path and fully qualified names.

-- 1. Generic updated_at maintenance trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_workspaces_set_updated_at
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_workspace_members_set_updated_at
  BEFORE UPDATE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_projects_set_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_tasks_set_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Collision-resistant workspace slug generator (no extension search_path dependency)
CREATE OR REPLACE FUNCTION public.generate_workspace_slug(p_name text)
RETURNS text
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_base text;
  v_suffix text;
BEGIN
  v_base := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_name, 'workspace')));
  v_base := pg_catalog.regexp_replace(v_base, '[^a-z0-9]+', '-', 'g');
  v_base := pg_catalog.regexp_replace(v_base, '^-+|-+$', '', 'g');
  v_base := pg_catalog.substr(v_base, 1, 40);
  IF v_base = '' THEN
    v_base := 'workspace';
  END IF;

  v_suffix := pg_catalog.substr(pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 8);
  RETURN v_base || '-' || v_suffix;
END;
$$;

-- 3. Ensure every newly created workspace grants its owner initial ADMIN membership
CREATE OR REPLACE FUNCTION public.handle_new_workspace_owner_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.workspace_members (workspace_id, user_id, role, invited_by)
  VALUES (NEW.id, NEW.owner_id, 'ADMIN', NEW.owner_id)
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_workspaces_add_owner_admin
  AFTER INSERT ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_workspace_owner_membership();

-- 4. Automatic profile + personal workspace provisioning on Supabase Auth signup
--    (trg_workspaces_add_owner_admin automatically inserts the ADMIN membership row)
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_raw_name text;
  v_name text;
  v_first_name text;
  v_workspace_name text;
  v_avatar_color text;
BEGIN
  v_raw_name := pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data ->> 'name', ''));
  IF pg_catalog.char_length(v_raw_name) < 2 THEN
    v_raw_name := pg_catalog.split_part(COALESCE(NEW.email, 'User'), '@', 1);
  END IF;
  v_name := pg_catalog.substr(v_raw_name, 1, 80);
  IF pg_catalog.char_length(v_name) < 2 THEN
    v_name := 'User';
  END IF;

  v_avatar_color := COALESCE(NEW.raw_user_meta_data ->> 'avatar_color', 'bg-indigo-600');
  IF v_avatar_color NOT IN (
    'bg-indigo-600',
    'bg-violet-600',
    'bg-sky-600',
    'bg-emerald-600',
    'bg-amber-600',
    'bg-rose-600'
  ) THEN
    v_avatar_color := 'bg-indigo-600';
  END IF;

  INSERT INTO public.profiles (id, name, email, avatar_color)
  VALUES (NEW.id, v_name, pg_catalog.lower(NEW.email), v_avatar_color);

  v_first_name := pg_catalog.split_part(v_name, ' ', 1);
  IF v_first_name = '' THEN
    v_first_name := 'My';
  END IF;
  v_workspace_name := pg_catalog.substr(v_first_name || '''s Workspace', 1, 80);

  INSERT INTO public.workspaces (name, slug, description, owner_id, is_personal)
  VALUES (
    v_workspace_name,
    public.generate_workspace_slug(v_workspace_name),
    'Personal workspace created automatically at signup.',
    NEW.id,
    true
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 5. Keep profiles.email synchronized when auth.users.email changes
CREATE OR REPLACE FUNCTION public.sync_profile_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email AND NEW.email IS NOT NULL THEN
    UPDATE public.profiles
    SET email = pg_catalog.lower(NEW.email)
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_email_updated
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_email();

-- 6. Protect immutable workspace fields and enforce owner transfer to an existing ADMIN
CREATE OR REPLACE FUNCTION public.guard_workspace_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Workspace id cannot be modified.';
  END IF;

  IF NEW.is_personal IS DISTINCT FROM OLD.is_personal THEN
    RAISE EXCEPTION 'Workspace personal flag cannot be modified.';
  END IF;

  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Workspace created_at cannot be modified.';
  END IF;

  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    IF auth.uid() IS NOT NULL AND auth.uid() IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Only the current workspace owner can transfer ownership.';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.workspace_members wm
      WHERE wm.workspace_id = NEW.id
        AND wm.user_id = NEW.owner_id
        AND wm.role = 'ADMIN'
    ) THEN
      RAISE EXCEPTION 'New workspace owner must be an existing ADMIN member of the workspace.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_workspaces_guard_update
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.guard_workspace_update();

-- 7. Concurrency-safe workspace owner, last-ADMIN, and active project-manager protection.
--    Locks the parent workspace row (FOR UPDATE) so concurrent demotions/removals serialize.
--    Safely permits ON DELETE CASCADE when the parent workspace row no longer exists.
CREATE OR REPLACE FUNCTION public.protect_workspace_owner_and_last_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid;
  v_admin_count integer;
BEGIN
  SELECT w.owner_id INTO v_owner_id
  FROM public.workspaces w
  WHERE w.id = OLD.workspace_id
  FOR UPDATE;

  -- Parent workspace is being deleted (cascade delete allowed)
  IF NOT FOUND THEN
    RETURN OLD;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.user_id = v_owner_id THEN
      RAISE EXCEPTION 'The workspace owner cannot be removed.';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.projects p
      WHERE p.workspace_id = OLD.workspace_id
        AND p.manager_id = OLD.user_id
    ) THEN
      RAISE EXCEPTION 'Cannot remove a member who is managing projects in this workspace. Reassign project managers first.';
    END IF;

    IF OLD.role = 'ADMIN' THEN
      SELECT pg_catalog.count(*) INTO v_admin_count
      FROM public.workspace_members wm
      WHERE wm.workspace_id = OLD.workspace_id
        AND wm.role = 'ADMIN';

      IF v_admin_count <= 1 THEN
        RAISE EXCEPTION 'Cannot remove the last ADMIN of the workspace.';
      END IF;
    END IF;

    RETURN OLD;
  END IF;

  -- TG_OP = 'UPDATE': lock immutable identity and audit columns
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.invited_by IS DISTINCT FROM OLD.invited_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Membership identifiers, invited_by, and created_at cannot be modified.';
  END IF;

  IF OLD.user_id = v_owner_id AND NEW.role <> 'ADMIN' THEN
    RAISE EXCEPTION 'The workspace owner must remain an ADMIN.';
  END IF;

  IF OLD.role = 'ADMIN' AND NEW.role <> 'ADMIN' THEN
    SELECT pg_catalog.count(*) INTO v_admin_count
    FROM public.workspace_members wm
    WHERE wm.workspace_id = OLD.workspace_id
      AND wm.role = 'ADMIN';

    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot demote the last ADMIN of the workspace.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_workspace_members_protect_owner_admin
  BEFORE UPDATE OR DELETE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.protect_workspace_owner_and_last_admin();

-- 8. Clean up project_members and task_assignees when a member leaves a workspace
CREATE OR REPLACE FUNCTION public.cleanup_removed_member_assignments()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.project_members pm
  USING public.projects p
  WHERE pm.project_id = p.id
    AND p.workspace_id = OLD.workspace_id
    AND pm.user_id = OLD.user_id;

  DELETE FROM public.task_assignees ta
  USING public.tasks t
  WHERE ta.task_id = t.id
    AND t.workspace_id = OLD.workspace_id
    AND ta.user_id = OLD.user_id;

  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_workspace_members_cleanup_assignments
  AFTER DELETE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_removed_member_assignments();

-- 9. Cross-tenant membership validation for project managers, project members, and task assignees
CREATE OR REPLACE FUNCTION public.ensure_project_manager_is_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = NEW.workspace_id
      AND wm.user_id = NEW.manager_id
  ) THEN
    RAISE EXCEPTION 'Project manager must be a member of the project workspace.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_projects_validate_manager
  BEFORE INSERT OR UPDATE OF workspace_id, manager_id ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.ensure_project_manager_is_member();

CREATE OR REPLACE FUNCTION public.ensure_project_member_in_workspace()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_workspace_id uuid;
BEGIN
  SELECT p.workspace_id INTO v_workspace_id
  FROM public.projects p
  WHERE p.id = NEW.project_id;

  IF NOT FOUND OR NOT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = v_workspace_id
      AND wm.user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Project member must belong to the project workspace.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_project_members_validate_workspace
  BEFORE INSERT OR UPDATE ON public.project_members
  FOR EACH ROW EXECUTE FUNCTION public.ensure_project_member_in_workspace();

CREATE OR REPLACE FUNCTION public.ensure_task_assignee_in_workspace()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_workspace_id uuid;
BEGIN
  SELECT t.workspace_id INTO v_workspace_id
  FROM public.tasks t
  WHERE t.id = NEW.task_id;

  IF NOT FOUND OR NOT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = v_workspace_id
      AND wm.user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Task assignee must belong to the task workspace.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_task_assignees_validate_workspace
  BEFORE INSERT OR UPDATE ON public.task_assignees
  FOR EACH ROW EXECUTE FUNCTION public.ensure_task_assignee_in_workspace();

-- 10. Immutable column locks and column-level write guards (defense in depth with RLS)
CREATE OR REPLACE FUNCTION public.enforce_profile_update_permissions()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Profile id cannot be modified.';
  END IF;

  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Profile created_at cannot be modified.';
  END IF;

  IF auth.uid() IS NOT NULL AND NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Profile email is managed via authentication and cannot be updated directly.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_enforce_update_cols
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_update_permissions();

CREATE OR REPLACE FUNCTION public.enforce_project_immutability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Project id, workspace_id, created_by, and created_at cannot be modified.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_projects_enforce_immutability
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.enforce_project_immutability();

CREATE OR REPLACE FUNCTION public.enforce_task_update_permissions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id uuid;
  v_is_admin boolean;
BEGIN
  -- Always lock immutable identity, tenant, creator, and audit timestamp
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Task id, workspace_id, created_by, and created_at cannot be modified.';
  END IF;

  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = OLD.workspace_id
      AND wm.user_id = v_actor_id
      AND wm.role = 'ADMIN'
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    IF NEW.project_id IS DISTINCT FROM OLD.project_id
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.priority IS DISTINCT FROM OLD.priority
       OR NEW.start_date IS DISTINCT FROM OLD.start_date
       OR NEW.due_date IS DISTINCT FROM OLD.due_date THEN
      RAISE EXCEPTION 'Only workspace ADMINs can edit task details other than status.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tasks_enforce_update_cols
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_task_update_permissions();

CREATE OR REPLACE FUNCTION public.enforce_subtask_update_permissions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id uuid;
  v_is_admin boolean;
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Subtask id and created_at cannot be modified.';
  END IF;

  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.tasks t
    JOIN public.workspace_members wm ON wm.workspace_id = t.workspace_id
    WHERE t.id = OLD.task_id
      AND wm.user_id = v_actor_id
      AND wm.role = 'ADMIN'
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    IF NEW.task_id IS DISTINCT FROM OLD.task_id
       OR NEW.title IS DISTINCT FROM OLD.title THEN
      RAISE EXCEPTION 'Only workspace ADMINs can rename or move subtasks.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_subtasks_enforce_update_cols
  BEFORE UPDATE ON public.subtasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_subtask_update_permissions();

CREATE OR REPLACE FUNCTION public.enforce_notification_update_permissions()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
       OR NEW.recipient_id IS DISTINCT FROM OLD.recipient_id
       OR NEW.actor_id IS DISTINCT FROM OLD.actor_id
       OR NEW.type IS DISTINCT FROM OLD.type
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.message IS DISTINCT FROM OLD.message
       OR NEW.related_task_id IS DISTINCT FROM OLD.related_task_id
       OR NEW.related_project_id IS DISTINCT FROM OLD.related_project_id
       OR NEW.deadline_key IS DISTINCT FROM OLD.deadline_key
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Only notification read state (is_read) can be updated.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notifications_enforce_update_cols
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.enforce_notification_update_permissions();

-- Explicitly revoke direct execution from PUBLIC, anon, AND authenticated on all internal functions
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_workspace_slug(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_workspace_owner_membership() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_profile_email() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_workspace_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_workspace_owner_and_last_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cleanup_removed_member_assignments() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ensure_project_manager_is_member() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ensure_project_member_in_workspace() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ensure_task_assignee_in_workspace() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_profile_update_permissions() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_project_immutability() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_task_update_permissions() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_subtask_update_permissions() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_notification_update_permissions() FROM PUBLIC, anon, authenticated;
