import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Armchair,
  BusFront,
  Cctv,
  FlaskConical,
  RefreshCw,
  Route,
  Search,
  UserRound,
  Users,
  VideoOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../layouts/AdminLayout';
import { StatCard } from '../../components/StatCard';
import { CrowdBadge, ModeBadge } from '../../components/CrowdBadge';
import { ModeBanner } from '../../components/ModeBanner';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { adminService, occupancyService } from '../../services/api';
import type { Bus } from '../../types';
import { formatRelativeTime } from '../../utils/format';

export function AdminDashboardPage() {
  const [data, setData] = useState<Awaited<ReturnType<typeof adminService.dashboard>> | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'GREEN' | 'YELLOW' | 'RED' | 'OFFLINE'>('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'arrival' | 'occupancy' | 'number'>('arrival');
  const [loading, setLoading] = useState(true);
  const [ticking, setTicking] = useState(false);
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await adminService.dashboard();
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = window.setInterval(load, 25000);
    return () => window.clearInterval(id);
  }, [load]);

  const handleDemoTick = async () => {
    setTicking(true);
    try {
      const res = await occupancyService.demoTick();
      setToast(res.message);
      await load();
      window.setTimeout(() => setToast(''), 4000);
    } finally {
      setTicking(false);
    }
  };

  const filteredBuses: Bus[] = (data?.buses || [])
    .filter((b) => {
      if (filter === 'OFFLINE') return !b.camera || b.camera.connection_status !== 'ONLINE';
      if (filter === 'GREEN' || filter === 'YELLOW' || filter === 'RED') {
        return b.latest_occupancy?.crowd_status === filter;
      }
      return true;
    })
    .filter((b) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${b.bus_number} ${b.bus_name} ${b.route?.route_number || ''} ${b.route?.route_name || ''}`
        .toLowerCase()
        .includes(q);
    })
    .sort((a, b) => {
      if (sortBy === 'occupancy') {
        return (
          (b.latest_occupancy?.occupancy_percentage || 0) -
          (a.latest_occupancy?.occupancy_percentage || 0)
        );
      }
      if (sortBy === 'number') return a.bus_number.localeCompare(b.bus_number);
      return a.estimated_arrival_minutes - b.estimated_arrival_minutes;
    });

  if (loading || !data) {
    return (
      <AdminLayout>
        <LoadingSpinner label="Loading fleet telemetry..." />
      </AdminLayout>
    );
  }

  const s = data.summary;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Admin Operations Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Live overview of campus fleet occupancy, CCTV health, and crowd distribution.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDemoTick}
              disabled={ticking}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              {ticking ? 'Simulating...' : 'Simulate Demo Tick'}
            </button>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
            {toast}
          </div>
        )}

        <ModeBanner mode={s.system_mode} />

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7 gap-4">
          <StatCard label="Total Buses" value={s.total_buses} icon={BusFront} tone="slate" />
          <StatCard label="Active Buses" value={s.active_buses} icon={Activity} tone="blue" />
          <StatCard label="Total Routes" value={s.total_routes} icon={Route} tone="teal" />
          <StatCard label="Seats Available" value={s.buses_green} sublabel="GREEN" icon={Armchair} tone="green" />
          <StatCard label="Standing Only" value={s.buses_yellow} sublabel="YELLOW" icon={UserRound} tone="amber" />
          <StatCard label="Fully Crowded" value={s.buses_red} sublabel="RED" icon={Users} tone="red" />
          <StatCard
            label="Offline CCTV"
            value={s.offline_cameras}
            sublabel={`of ${s.total_cameras} cams`}
            icon={VideoOff}
            tone={s.offline_cameras > 0 ? 'red' : 'green'}
          />
        </div>

        {/* Live Monitoring Table */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 p-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Live Fleet Monitoring
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search bus or route..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs outline-none focus:border-teal-500"
                />
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                {(['ALL', 'GREEN', 'YELLOW', 'RED', 'OFFLINE'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      filter === f
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'arrival' | 'occupancy' | 'number')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
              >
                <option value="arrival">Sort: Arrival</option>
                <option value="occupancy">Sort: Occupancy %</option>
                <option value="number">Sort: Bus #</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Bus</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Capacity</th>
                  <th className="px-4 py-3">Passengers</th>
                  <th className="px-4 py-3">Occupancy</th>
                  <th className="px-4 py-3">Crowd Status</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">CCTV</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBuses.map((bus) => {
                  const occ = bus.latest_occupancy;
                  const camOnline = bus.camera?.connection_status === 'ONLINE';
                  return (
                    <tr key={bus.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {bus.bus_number}
                        </div>
                        <div className="text-xs text-slate-500">{bus.bus_name}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {bus.route ? (
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {bus.route.route_number} · {bus.route.route_name}
                          </span>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">{bus.capacity}</td>
                      <td className="px-4 py-3 text-xs font-bold">{occ?.passenger_count ?? '—'}</td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {occ ? `${occ.occupancy_percentage}%` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {occ ? <CrowdBadge status={occ.crowd_status} compact /> : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {occ ? <ModeBadge mode={occ.detection_mode} /> : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            camOnline
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          }`}
                        >
                          <Cctv className="h-3 w-3" />
                          {bus.camera?.connection_status || 'NONE'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {formatRelativeTime(occ?.recorded_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to="/admin/buses"
                          className="text-xs font-semibold text-teal-600 hover:underline"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })}
                {filteredBuses.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-xs text-slate-400">
                      No buses match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
