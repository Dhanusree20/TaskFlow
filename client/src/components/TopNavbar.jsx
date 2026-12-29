import { Link, useLocation } from 'react-router-dom';
import { Menu, ChevronRight, Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { NAV_ITEMS } from './Sidebar.jsx';
import SearchBar from './SearchBar.jsx';
import NotificationDropdown from './NotificationDropdown.jsx';
import ProfileDropdown from './ProfileDropdown.jsx';

export default function TopNavbar() {
  const { activeAuthWorkspace } = useAuth();
  const { setMobileMenuOpen } = useWorkspace();
  const location = useLocation();

  const currentNav = NAV_ITEMS.find((item) => location.pathname.startsWith(item.to));
  const pageTitle = currentNav?.label || 'Dashboard';
  const workspaceName = activeAuthWorkspace?.name || 'Workspace';

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: mobile menu + breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-[#1E293B] hover:bg-slate-50 shrink-0"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-sm min-w-0">
          <Link
            to="/dashboard"
            className="text-[#64748B] hover:text-[#1E293B] transition-colors truncate"
          >
            {workspaceName}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span className="font-semibold text-[#1E293B] truncate">{pageTitle}</span>
        </nav>

        <span className="sm:hidden text-sm font-semibold text-[#1E293B] truncate">
          {pageTitle}
        </span>
      </div>

      {/* Center: global search */}
      <div className="hidden md:flex flex-1 justify-center px-2">
        <SearchBar />
      </div>

      {/* Right: workspace badge, notifications, profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {activeAuthWorkspace && (
          <div
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#64748B]"
            title="Active workspace"
          >
            <Building2 className="h-3.5 w-3.5 text-[#6366F1]" />
            <span className="truncate max-w-[140px]">{workspaceName}</span>
            <span className="text-slate-300">|</span>
            <span className="text-[#6366F1] font-semibold">{activeAuthWorkspace.role}</span>
          </div>
        )}

        <NotificationDropdown key={activeAuthWorkspace?.id || 'no-workspace'} />
        <span className="h-6 w-px bg-[#E2E8F0] hidden sm:block" aria-hidden="true" />
        <ProfileDropdown />
      </div>
    </header>
  );
}
