import { Layers, Server, LayoutTemplate } from 'lucide-react';

export default function HomePage() {
  return (
    <section className="max-w-3xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 shadow-xs">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-[#6366F1] text-xs font-medium border border-indigo-100">
          <Layers className="h-3.5 w-3.5" />
          Project Initialized
        </div>

        <h1 className="mt-4 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
          TaskFlow Development Environment
        </h1>

        <p className="mt-3 text-base text-slate-600 leading-relaxed">
          The frontend and backend project architecture is configured and ready for feature
          development. Authentication, workspaces, projects, and task workflows will be added in
          upcoming phases.
        </p>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <LayoutTemplate className="h-4 w-4 text-[#6366F1]" />
              Frontend Client
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              React, Vite, Tailwind CSS, React Router, Axios, Lucide React, and Recharts.
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Server className="h-4 w-4 text-[#6366F1]" />
              Backend API
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              Node.js, Express.js, and Mongoose prepared for multi-tenant REST APIs.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
