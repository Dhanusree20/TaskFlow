import { Outlet, Link } from 'react-router-dom';
import { Layers } from 'lucide-react';

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#6366F1] text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              TaskFlow
            </span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-2">
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-indigo-50 text-[#6366F1] border border-indigo-100">
              Environment Ready
            </span>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Outlet />
      </main>

      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-500 flex items-center justify-between">
          <span>TaskFlow</span>
          <span>Multi-Tenant SaaS Platform</span>
        </div>
      </footer>
    </div>
  );
}
