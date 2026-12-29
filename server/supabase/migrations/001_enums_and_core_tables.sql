-- TaskFlow Supabase Migration 001
-- Enums and core identity / multi-tenant workspace tables.
-- NOTE: File created during Phase 1 planning. Not yet executed against Supabase.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Application enums (matching existing TaskFlow terminology exactly)
CREATE TYPE public.workspace_role AS ENUM ('ADMIN', 'USER');
CREATE TYPE public.priority_level AS ENUM ('Low', 'Medium', 'High');
CREATE TYPE public.project_status AS ENUM ('Planning', 'Active', 'At Risk', 'Completed');
CREATE TYPE public.task_status AS ENUM ('To Do', 'In Progress', 'In Review', 'Completed');
CREATE TYPE public.notification_type AS ENUM (
  'TASK_ASSIGNED',
  'TASK_STATUS_UPDATED',
  'TASK_DUE_SOON',
  'TASK_COMPLETED'
);

-- Public user profiles linked 1:1 with Supabase auth.users
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  email text NOT NULL CHECK (
    char_length(btrim(email)) BETWEEN 3 AND 254
    AND email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
  ),
  avatar_color text NOT NULL DEFAULT 'bg-indigo-600' CHECK (
    avatar_color IN (
      'bg-indigo-600',
      'bg-violet-600',
      'bg-sky-600',
      'bg-emerald-600',
      'bg-amber-600',
      'bg-rose-600'
    )
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_profiles_email_lower ON public.profiles (lower(email));

-- Multi-tenant workspaces (organizations / personal workspaces)
CREATE TABLE public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  slug text NOT NULL CHECK (char_length(btrim(slug)) BETWEEN 2 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 240),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_personal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_workspaces_slug_lower ON public.workspaces (lower(slug));
CREATE INDEX idx_workspaces_owner_id ON public.workspaces (owner_id);

-- Workspace memberships with tenant-scoped ADMIN / USER roles
CREATE TABLE public.workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.workspace_role NOT NULL DEFAULT 'USER',
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_workspace_members_workspace_user UNIQUE (workspace_id, user_id)
);

CREATE INDEX idx_workspace_members_user_id ON public.workspace_members (user_id);
CREATE INDEX idx_workspace_members_workspace_role ON public.workspace_members (workspace_id, role);
