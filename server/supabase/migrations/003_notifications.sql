-- TaskFlow Supabase Migration 003
-- Persistent in-app notifications with duplicate deadline protection
-- and composite same-workspace FK integrity.
-- NOTE: File created during Phase 1 planning. Not yet executed against Supabase.

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  type public.notification_type NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 140),
  message text NOT NULL DEFAULT '' CHECK (char_length(message) <= 300),
  related_task_id uuid,
  related_project_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  deadline_key text CHECK (deadline_key IS NULL OR char_length(deadline_key) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Composite FKs (MATCH SIMPLE allows NULLs; PostgreSQL 15+ column-specific SET NULL preserves workspace_id)
  CONSTRAINT fk_notifications_task_same_workspace
    FOREIGN KEY (related_task_id, workspace_id)
    REFERENCES public.tasks (id, workspace_id)
    MATCH SIMPLE
    ON DELETE SET NULL (related_task_id),
  CONSTRAINT fk_notifications_project_same_workspace
    FOREIGN KEY (related_project_id, workspace_id)
    REFERENCES public.projects (id, workspace_id)
    MATCH SIMPLE
    ON DELETE SET NULL (related_project_id)
);

CREATE INDEX idx_notifications_workspace_recipient_read_created
  ON public.notifications (workspace_id, recipient_id, is_read, created_at DESC);

CREATE INDEX idx_notifications_recipient_id ON public.notifications (recipient_id);
CREATE INDEX idx_notifications_related_task_id ON public.notifications (related_task_id);
CREATE INDEX idx_notifications_related_project_id ON public.notifications (related_project_id);

-- Partial unique index mirrors MongoDB sparse unique index on deadlineKey
CREATE UNIQUE INDEX idx_notifications_deadline_key_unique
  ON public.notifications (deadline_key)
  WHERE deadline_key IS NOT NULL;
