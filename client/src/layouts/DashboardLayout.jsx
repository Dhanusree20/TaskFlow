import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import TopNavbar from '../components/TopNavbar.jsx';
import SearchBar from '../components/SearchBar.jsx';
import ProjectDetailModal from '../components/ProjectDetailModal.jsx';

export default function DashboardLayout() {
  const { activeAuthWorkspace } = useAuth();
  const { setSearchQuery, setSelectedProjectId } = useWorkspace();
  const activeWorkspaceKey = activeAuthWorkspace?.id || 'no-workspace';

  // Reset global search and modal selections whenever active workspace changes
  useEffect(() => {
    setSearchQuery('');
    setSelectedProjectId(null);
  }, [activeWorkspaceKey, setSearchQuery, setSelectedProjectId]);

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] text-[#1E293B] flex overflow-x-clip">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <TopNavbar />

        {/* Mobile/compact search bar */}
        <div className="md:hidden px-4 pt-3 bg-[#F8FAFC]">
          <SearchBar />
        </div>

        <main className="flex-1 min-w-0 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* Remount active route tree on workspace switch to clear all stale workspace data */}
          <div key={activeWorkspaceKey} className="contents">
            <Outlet />
          </div>
        </main>
      </div>

      <ProjectDetailModal />
    </div>
  );
}
