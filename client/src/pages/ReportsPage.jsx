import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  CheckCircle2,
  FolderKanban,
  AlertTriangle,
  TrendingUp,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { dashboardService } from '../services/dashboardService.js';
import AnalyticsSection from '../components/AnalyticsSection.jsx';
import StatCard from '../components/StatCard.jsx';

const PRIORITY_COLORS = {
  High: '#EF4444',
  Medium: '#F59E0B',
  Low: '#6366F1',
};

const COMP_COLORS = {
  Completed: '#16A34A',
  Pending: '#F59E0B',
};

export default function ReportsPage() {
  const { activeAuthWorkspace } = useAuth();
  const workspaceId = activeAuthWorkspace?.id;

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReports = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError('');
    try {
      const data = await dashboardService.getReports(workspaceId);
      setReport(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load workspace reports.');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const stats = report?.stats || {
    totalProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    completionPercentage: 0,
  };

  const teamData = (report?.teamDistribution || []).map((m) => ({
    name: m.name.split(/\s+/)[0],
    completed: m.completed,
    pending: m.pending,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1E293B]">Reports</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Live analytics aggregated from PostgreSQL records for{' '}
          {activeAuthWorkspace?.name || 'your workspace'}.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#EF4444]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={fetchReports} className="text-xs font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
          <p className="text-sm text-[#64748B]">Aggregating workspace reports...</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Completion Rate"
              value={`${stats.completionPercentage}%`}
              sublabel={`${stats.completedTasks} of ${stats.totalTasks} tasks`}
              icon={TrendingUp}
              tone="success"
            />
            <StatCard
              label="Total Projects"
              value={stats.totalProjects}
              sublabel="In active workspace"
              icon={FolderKanban}
              tone="primary"
            />
            <StatCard
              label="Tasks Completed"
              value={stats.completedTasks}
              sublabel={`${stats.pendingTasks} pending`}
              icon={CheckCircle2}
              tone="success"
            />
            <StatCard
              label="Overdue Tasks"
              value={stats.overdueTasks}
              sublabel="Past due date and open"
              icon={AlertTriangle}
              tone={stats.overdueTasks > 0 ? 'danger' : 'primary'}
            />
          </div>

          <AnalyticsSection
            completionTrend={report?.monthlyTrend || []}
            tasksByStatus={report?.tasksByStatus || []}
            projects={report?.projectProgress || []}
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Completed vs Pending */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0 flex flex-col">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-[#1E293B]">Completed vs Pending</h2>
                <p className="text-xs text-[#64748B]">Overall task closure balance</p>
              </div>
              {stats.totalTasks === 0 ? (
                <div className="flex-1 flex items-center justify-center py-10 text-xs text-[#64748B]">
                  No tasks available yet.
                </div>
              ) : (
                <>
                  <div className="h-52 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={report?.completedVsPending || []}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={74}
                          paddingAngle={3}
                          strokeWidth={0}
                        >
                          {(report?.completedVsPending || []).map((entry) => (
                            <Cell key={entry.name} fill={COMP_COLORS[entry.name] || '#94A3B8'} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-auto flex items-center justify-center gap-6 text-xs">
                    {(report?.completedVsPending || []).map((item) => (
                      <span key={item.name} className="inline-flex items-center gap-1.5 text-[#64748B]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: COMP_COLORS[item.name] }}
                        />
                        {item.name}:{' '}
                        <strong className="text-[#1E293B] tabular-nums">{item.value}</strong>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Tasks by Priority */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-[#1E293B]">Tasks by Priority</h2>
                <p className="text-xs text-[#64748B]">Priority distribution across workspace</p>
              </div>
              {stats.totalTasks === 0 ? (
                <div className="h-60 flex items-center justify-center text-xs text-[#64748B]">
                  No tasks available yet.
                </div>
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report?.tasksByPriority || []}
                      margin={{ top: 8, right: 12, left: -24, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="priority"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#64748B' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#64748B' }}
                      />
                      <Tooltip cursor={{ fill: '#F1F5F9' }} />
                      <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]} barSize={40}>
                        {(report?.tasksByPriority || []).map((entry) => (
                          <Cell key={entry.priority} fill={PRIORITY_COLORS[entry.priority]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Team Task Distribution */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-[#1E293B]">Team Task Distribution</h2>
                <p className="text-xs text-[#64748B]">Completed vs pending per member</p>
              </div>
              {teamData.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-xs text-[#64748B]">
                  No members found.
                </div>
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={teamData} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#64748B' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#64748B' }}
                      />
                      <Tooltip cursor={{ fill: '#F1F5F9' }} />
                      <Bar dataKey="completed" name="Completed" stackId="a" fill="#16A34A" barSize={28} />
                      <Bar
                        dataKey="pending"
                        name="Pending"
                        stackId="a"
                        fill="#6366F1"
                        radius={[6, 6, 0, 0]}
                        barSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
