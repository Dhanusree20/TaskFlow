import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar.jsx';
import TopNavbar from '../components/TopNavbar.jsx';
import SearchBar from '../components/SearchBar.jsx';
import ProjectDetailModal from '../components/ProjectDetailModal.jsx';

export default function DashboardLayout() {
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
          <Outlet />
        </main>
      </div>

      <ProjectDetailModal />
    </div>
  );
}
