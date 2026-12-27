import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

const STATUS_COLORS = {
  'To Do': '#94A3B8',
  'In Progress': '#6366F1',
  'In Review': '#F59E0B',
  Completed: '#16A34A',
};

function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-md px-3 py-2 text-xs">
      {label && <p className="font-semibold text-[#1E293B] mb-1">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#64748B]">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || entry.payload?.fill || '#6366F1' }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-[#1E293B] tabular-nums">
              {entry.value}
              {suffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AnalyticsSection({
  completionTrend = [],
  tasksByStatus = [],
  projects = [],
  trendSubtitle = 'Created vs completed (last 6 months)',
}) {
  const totalTasks = tasksByStatus.reduce((sum, item) => sum + (item.value || 0), 0);
  const trendKey = completionTrend[0]?.month !== undefined ? 'month' : 'week';

  const projectData = projects.slice(0, 6).map((p) => {
    const rawName = p.title || p.name || 'Project';
    return {
      name: rawName.length > 16 ? `${rawName.slice(0, 15)}…` : rawName,
      progress: p.progress ?? 0,
    };
  });

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
      {/* 1. Task Completion Trend */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#1E293B]">Task Completion</h3>
            <p className="text-xs text-[#64748B]">{trendSubtitle}</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#6366F1]" />
              Done
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-300" />
              New
            </span>
          </div>
        </div>
        <div className="h-60 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={completionTrend} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="taskflowCompletedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366F1" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#6366F1" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey={trendKey}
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
              <Tooltip content={<ChartTooltip />} />
              <Area
                type="monotone"
                dataKey="created"
                name="Created"
                stroke="#94A3B8"
                strokeWidth={2}
                fill="none"
              />
              <Area
                type="monotone"
                dataKey="completed"
                name="Completed"
                stroke="#6366F1"
                strokeWidth={2.5}
                fill="url(#taskflowCompletedFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Tasks by Status */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0 flex flex-col">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-[#1E293B]">Tasks by Status</h3>
          <p className="text-xs text-[#64748B]">Live distribution across workspace</p>
        </div>
        {totalTasks === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
            <p className="text-sm font-medium text-[#1E293B]">No tasks yet</p>
            <p className="mt-1 text-xs text-[#64748B]">Status breakdown appears once tasks exist.</p>
          </div>
        ) : (
          <>
            <div className="relative h-48 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={tasksByStatus}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={78}
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {tasksByStatus.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#94A3B8'} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-[#1E293B] tabular-nums">{totalTasks}</span>
                <span className="text-[11px] font-medium text-[#64748B]">Total tasks</span>
              </div>
            </div>
            <div className="mt-auto grid grid-cols-2 gap-x-4 gap-y-2 pt-2">
              {tasksByStatus.map((item) => (
                <div key={item.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-[#64748B] truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: STATUS_COLORS[item.name] }}
                    />
                    {item.name}
                  </span>
                  <span className="font-semibold text-[#1E293B] tabular-nums">{item.value}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 3. Project Progress */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0 flex flex-col">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-[#1E293B]">Project Progress</h3>
          <p className="text-xs text-[#64748B]">Task completion rate per project</p>
        </div>
        {projectData.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
            <p className="text-sm font-medium text-[#1E293B]">No projects yet</p>
            <p className="mt-1 text-xs text-[#64748B]">Create a project to track completion here.</p>
          </div>
        ) : (
          <div className="h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={projectData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => `${v}%`}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={108}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: '#F1F5F9' }} />
                <Bar
                  dataKey="progress"
                  name="Progress"
                  fill="#6366F1"
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
