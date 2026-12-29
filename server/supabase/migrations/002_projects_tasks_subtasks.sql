-- TaskFlow Supabase Migration 002
-- Projects, project members, tasks, task assignees, and normalized subtasks.
-- NOTE: File created during Phase 1 planning. Not yet executed against Supabase.

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  manager_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  priority public.priority_level NOT NULL DEFAULT 'Medium',
  status public.project_status NOT NULL DEFAULT 'Planning',
  start_date date,
  due_date date,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_projects_date_order CHECK (
    due_date IS NULL OR start_date IS NULL OR due_date >= start_date
  ),
  -- Supports composite FK from tasks so a task cannot reference another workspace's project
  CONSTRAINT uq_projects_id_workspace UNIQUE (id, workspace_id)
);

CREATE INDEX idx_projects_workspace_status ON public.projects (workspace_id, status);
CREATE INDEX idx_projects_workspace_priority ON public.projects (workspace_id, priority);
CREATE INDEX idx_projects_workspace_due_date ON public.projects (workspace_id, due_date);
CREATE INDEX idx_projects_manager_id ON public.projects (manager_id);

-- Relational join table replacing MongoDB Project.members[]
CREATE TABLE public.project_members (
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id)
);

CREATE INDEX idx_project_members_user_id ON public.project_members (user_id);

-- Tasks strictly bound to a project in the same workspace
CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  priority public.priority_level NOT NULL DEFAULT 'Medium',
  status public.task_status NOT NULL DEFAULT 'To Do',
  start_date date,
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_tasks_project_same_workspace
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.projects (id, workspace_id)
    ON DELETE CASCADE,
  CONSTRAINT chk_tasks_date_order CHECK (
    due_date IS NULL OR start_date IS NULL OR due_date >= start_date
  ),
  -- Supports composite FK from notifications so related_task_id must share workspace_id
  CONSTRAINT uq_tasks_id_workspace UNIQUE (id, workspace_id)
);

CREATE INDEX idx_tasks_workspace_project ON public.tasks (workspace_id, project_id);
CREATE INDEX idx_tasks_workspace_status ON public.tasks (workspace_id, status);
CREATE INDEX idx_tasks_workspace_priority ON public.tasks (workspace_id, priority);
CREATE INDEX idx_tasks_workspace_due_date ON public.tasks (workspace_id, due_date);
CREATE INDEX idx_tasks_created_by ON public.tasks (created_by);

-- Relational join table replacing MongoDB Task.assignedTo[]
CREATE TABLE public.task_assignees (
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, user_id)
);

CREATE INDEX idx_task_assignees_user_id ON public.task_assignees (user_id);

-- Normalized table replacing embedded MongoDB Task.subtasks[]
CREATE TABLE public.subtasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_subtasks_task_created_at ON public.subtasks (task_id, created_at);
