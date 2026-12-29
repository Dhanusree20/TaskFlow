import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Layers,
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  Columns3,
  CalendarDays,
  Users,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsUpDown,
  Check,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import CreateWorkspaceModal from './CreateWorkspaceModal.jsx';
import { cn } from '../utils/formatters.js';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/my-tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/kanban', label: 'Kanban Board', icon: Columns3 },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/team', label: 'Team Members', icon: Users },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function getInitials(name = 'WS') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'WS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function SidebarContent({ collapsed = false, onNavigate, isMobile = false, onOpenCreateWorkspace }) {
  const { workspaces, activeAuthWorkspace, switchAuthWorkspace } = useAuth();
  const { toggleSidebar, setMobileMenuOpen } = useWorkspace();

  const [wsOpen, setWsOpen] = useState(false);
  const wsRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wsRef.current && !wsRef.current.contains(e.target)) setWsOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setWsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const currentWsName = activeAuthWorkspace?.name || 'Workspace';
  const currentWsRole = activeAuthWorkspace?.role || 'USER';

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Brand header */}
      <div
        className={cn(
          'h-16 border-b border-[#E2E8F0] flex items-center shrink-0',
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <NavLink
          to="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2.5 min-w-0"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#6366F1] text-white shadow-xs shrink-0">
            <Layers className="h-[18px] w-[18px]" />
          </span>
          {!collapsed && (
            <span className="text-[17px] font-bold tracking-tight text-[#1E293B] truncate">
              TaskFlow
            </span>
          )}
        </NavLink>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100 transition-colors"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Expand button when collapsed */}
      {!isMobile && collapsed && (
        <div className="pt-3 flex justify-center">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="p-2 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100 transition-colors"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Real Workspace Selector */}
      <div ref={wsRef} className={cn('relative px-3 pt-4 pb-2', collapsed && 'px-2')}>
        <button
          type="button"
          onClick={() => setWsOpen((o) => !o)}
          aria-expanded={wsOpen}
          title={collapsed ? `Workspace: ${currentWsName}` : undefined}
          className={cn(
            'w-full flex items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100/80 transition-colors',
            collapsed ? 'justify-center p-2' : 'gap-2.5 px-2.5 py-2'
          )}
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white bg-[#6366F1] shrink-0">
            {getInitials(currentWsName)}
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 text-left leading-tight">
                <span className="block text-sm font-semibold text-[#1E293B] truncate">
                  {currentWsName}
                </span>
                <span className="block text-[11px] text-[#64748B] truncate">
                  Role: {currentWsRole}
                </span>
              </span>
              <ChevronsUpDown className="h-4 w-4 text-[#64748B] shrink-0" />
            </>
          )}
        </button>

        {wsOpen && (
          <div
            className={cn(
              'absolute z-40 mt-2 bg-white border border-[#E2E8F0] rounded-xl shadow-lg p-1.5',
              collapsed ? 'left-full top-3 ml-2 w-56' : 'left-3 right-3'
            )}
          >
            <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
              Your Workspaces
            </p>
            <div className="max-h-60 overflow-y-auto space-y-0.5">
              {workspaces.map((ws) => {
                const isSelected = ws.id === activeAuthWorkspace?.id;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      switchAuthWorkspace(ws.id);
                      setWsOpen(false);
                      onNavigate?.();
                    }}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors',
                      isSelected ? 'bg-indigo-50 text-[#6366F1]' : 'hover:bg-slate-50 text-[#1E293B]'
                    )}
                  >
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-bold text-white bg-[#6366F1] shrink-0">
                      {getInitials(ws.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{ws.name}</p>
                      <p className="text-[11px] text-[#64748B] truncate">
                        {ws.role}
                        {ws.isPersonal ? ' · Personal' : ''}
                      </p>
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-[#6366F1] shrink-0" />}
                  </button>
                );
              })}
            </div>
            <div className="my-1.5 border-t border-[#E2E8F0]" />
            <button
              type="button"
              onClick={() => {
                setWsOpen(false);
                onOpenCreateWorkspace?.();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-sm font-medium text-[#6366F1] hover:bg-indigo-50 transition-colors"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-dashed border-[#6366F1]/50 bg-indigo-50/60 shrink-0">
                <Plus className="h-4 w-4" />
              </span>
              <span className="truncate">Create New Workspace</span>
            </button>
          </div>
        )}
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Sidebar navigation" className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {!collapsed && (
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
            Workspace
          </p>
        )}
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              cn(
                'relative flex items-center rounded-lg text-sm font-medium transition-colors',
                collapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5',
                isActive
                  ? 'bg-indigo-50 text-[#6366F1]'
                  : 'text-[#64748B] hover:text-[#1E293B] hover:bg-slate-50'
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#6366F1]"
                  />
                )}
                <Icon
                  className={cn(
                    'h-[18px] w-[18px] shrink-0',
                    isActive ? 'text-[#6366F1]' : 'text-[#64748B]'
                  )}
                />
                {!collapsed && <span className="truncate">{label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer status */}
      {!collapsed && (
        <div className="p-3 border-t border-[#E2E8F0] shrink-0">
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2.5">
            <p className="text-xs font-semibold text-[#1E293B] truncate">{currentWsName}</p>
            <p className="mt-0.5 text-[11px] text-[#64748B] leading-snug">
              Tenant-isolated workspace · {currentWsRole}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Sidebar() {
  const { createWorkspace } = useAuth();
  const { sidebarCollapsed, mobileMenuOpen, setMobileMenuOpen } = useWorkspace();
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const handleOpenCreateWorkspace = () => {
    setMobileMenuOpen(false);
    setCreateModalOpen(true);
  };

  return (
    <>
      <aside
        className={cn(
          'hidden lg:block sticky top-0 h-screen bg-white border-r border-[#E2E8F0] shrink-0 transition-[width] duration-200 ease-in-out z-30',
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        <SidebarContent
          collapsed={sidebarCollapsed}
          onOpenCreateWorkspace={handleOpenCreateWorkspace}
        />
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px] transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white border-r border-[#E2E8F0] shadow-xl">
            <SidebarContent
              collapsed={false}
              isMobile
              onNavigate={() => setMobileMenuOpen(false)}
              onOpenCreateWorkspace={handleOpenCreateWorkspace}
            />
          </aside>
        </div>
      )}

      <CreateWorkspaceModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreate={createWorkspace}
      />
    </>
  );
}
