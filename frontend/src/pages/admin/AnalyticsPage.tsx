import { useEffect, useState } from 'react';
import { Download, Activity, Cctv, ShieldCheck, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminLayout } from '../../layouts/AdminLayout';
import { StatCard } from '../../components/StatCard';
import { ModeBanner } from '../../components/ModeBanner';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { adminService, routeService } from '../../services/api';
import type { BusRoute } from '../../types';

const PIE_COLORS: Record<string, string> = {
  GREEN: '#16A34A',
  YELLOW: '#D97706',
  RED: '#DC2626',
};

export function AnalyticsPage() {
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [filters, setFilters] = useState({
    start_date: '',
    end_date: '',
    route_id: '',
    mode: '',
  });
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminService.analytics({
        start_date: filters.start_date || undefined,
        end_date: filters.end_date || undefined,
        route_id: filters.route_id || undefined,
        mode: filters.mode || undefined,
      });
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    routeService.list(false).then((r) => setRoutes(r.routes));
  }, []);

  useEffect(() => {
    load();
  }, [filters.start_date, filters.end_date, filters.route_id, filters.mode]);

  const handleExport = async () => {
    await adminService.exportCsv({
      start_date: filters.start_date || undefined,
      end_date: filters.end_date || undefined,
      route_id: filters.route_id || undefined,
      mode: filters.mode || undefined,
    });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Analytics & Reports
            </h1>
            <p className="text-sm text-slate-500">
              Aggregated occupancy metrics computed directly from database readings.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Download className="h-4 w-4" /> Export CSV Report
          </button>
        </div>

        {/* Filters */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-card grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Start Date</label>
            <input
              type="date"
              value={filters.start_date}
              onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">End Date</label>
            <input
              type="date"
              value={filters.end_date}
              onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Route</label>
            <select
              value={filters.route_id}
              onChange={(e) => setFilters({ ...filters, route_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
            >
              <option value="">All Routes</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.route_number} — {r.route_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Data Mode</label>
            <select
              value={filters.mode}
              onChange={(e) => setFilters({ ...filters, mode: e.target.value })}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm"
            >
              <option value="">All Modes</option>
              <option value="DEMO">DEMO Only</option>
              <option value="AI">AI Only</option>
            </select>
          </div>
        </div>

        {loading || !data ? (
          <LoadingSpinner label="Calculating analytics..." />
        ) : (
          <>
            <ModeBanner mode={data.summary.data_modes.includes('AI') ? 'AI' : 'DEMO'} />

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Average Occupancy"
                value={`${data.summary.average_occupancy}%`}
                sublabel={`Crowd level: ${data.summary.average_crowd_level}`}
                icon={TrendingUp}
                tone="teal"
              />
              <StatCard
                label="Total Readings"
                value={data.summary.total_readings}
                sublabel={`Avg ${data.summary.average_passengers} pax/reading`}
                icon={Activity}
                tone="blue"
              />
              <StatCard
                label="CCTV Availability"
                value={`${data.summary.cctv_availability_pct}%`}
                sublabel={`${data.summary.cctv_online}/${data.summary.cctv_total} online`}
                icon={Cctv}
                tone={data.summary.cctv_availability_pct >= 80 ? 'green' : 'amber'}
              />
              <StatCard
                label="Avg Detection Confidence"
                value={
                  data.summary.average_confidence != null
                    ? `${Math.round(data.summary.average_confidence * 100)}%`
                    : 'N/A'
                }
                sublabel="From recorded readings"
                icon={ShieldCheck}
                tone="slate"
              />
            </div>

            <div className="grid lg:grid-cols-12 gap-6">
              {/* Hourly Trend */}
              <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card">
                <h2 className="font-bold text-base mb-4">Hourly Occupancy Trend (%)</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.hourly_trends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                      <YAxis unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="average_occupancy"
                        name="Avg Occupancy %"
                        stroke="#0D9488"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Green/Yellow/Red Pie */}
              <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card">
                <h2 className="font-bold text-base mb-4">Crowd Status Distribution</h2>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.distribution}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={78}
                      >
                        {data.distribution.map((entry: any) => (
                          <Cell key={entry.status} fill={PIE_COLORS[entry.status]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-4 text-xs mt-2">
                  {data.distribution.map((d: any) => (
                    <span key={d.status} className="inline-flex items-center gap-1.5 font-medium">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[d.status] }}
                      />
                      {d.status}: {d.count}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Route-wise Occupancy */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card">
                <h2 className="font-bold text-base mb-4">Route-wise Average Occupancy (%)</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.route_wise_occupancy}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="route_number" tick={{ fontSize: 11 }} />
                      <YAxis unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="average_occupancy" name="Avg Occupancy %" fill="#0D9488" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Daily Trend */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card">
                <h2 className="font-bold text-base mb-4">Daily Occupancy Trend (%)</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.daily_trends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="average_occupancy" name="Avg Occupancy %" fill="#0F172A" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Most / Least Crowded Tables */}
            <div className="grid lg:grid-cols-2 gap-6">
              {[
                { title: 'Most Crowded Buses', rows: data.most_crowded_buses, tone: 'text-rose-600' },
                { title: 'Least Crowded Buses', rows: data.least_crowded_buses, tone: 'text-emerald-600' },
              ].map((panel) => (
                <div
                  key={panel.title}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card"
                >
                  <h2 className="font-bold text-base mb-3">{panel.title}</h2>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {panel.rows.map((b: any) => (
                      <div key={b.bus_id} className="flex items-center justify-between py-2.5">
                        <div>
                          <span className="font-bold">Bus {b.bus_number}</span>{' '}
                          <span className="text-slate-500 text-xs">· {b.bus_name} ({b.route_number})</span>
                        </div>
                        <span className={`font-bold ${panel.tone}`}>{b.average_occupancy}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
