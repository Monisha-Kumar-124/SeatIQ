import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, Sparkles, Calendar, Bus as BusIcon } from 'lucide-react';
import { StudentLayout } from '../../layouts/StudentLayout';
import { BusCard } from '../../components/BusCard';
import { ModeBanner } from '../../components/ModeBanner';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { busService, occupancyService, routeService } from '../../services/api';
import type { Bus, BusRoute, RecommendationResponse } from '../../types';

export function StudentDashboardPage() {
  const { user } = useAuth();
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<number | ''>(
    user?.selected_route_id ?? ''
  );
  const [buses, setBuses] = useState<Bus[]>([]);
  const [recommendation, setRecommendation] = useState<RecommendationResponse | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    routeService.list(false).then((res) => {
      setRoutes(res.routes);
      if (!selectedRouteId && res.routes.length > 0) {
        setSelectedRouteId(user?.selected_route_id ?? res.routes[0].id);
      }
    });
  }, [user?.selected_route_id]);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [busRes, recRes] = await Promise.all([
        busService.list({
          route_id: selectedRouteId || undefined,
          crowd_status: statusFilter === 'ALL' ? undefined : statusFilter,
          search: search.trim() || undefined,
          sort_by: 'arrival',
        }),
        occupancyService.recommendations(selectedRouteId ? Number(selectedRouteId) : undefined),
      ]);
      setBuses(busRes.buses);
      setRecommendation(recRes);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedRouteId, statusFilter, search]);

  useEffect(() => {
    loadData();
    const poll = window.setInterval(() => loadData(), 25000);
    return () => window.clearInterval(poll);
  }, [loadData]);

  const activeRoute = routes.find((r) => r.id === Number(selectedRouteId));
  const mode = buses.some((b) => b.latest_occupancy?.detection_mode === 'AI') ? 'AI' : 'DEMO';
  const recommendedId = recommendation?.recommended?.id;

  return (
    <StudentLayout>
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Calendar className="h-3.5 w-3.5" />
              {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} ·{' '}
              {now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Welcome, {user?.name?.split(' ')[0] || 'Student'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {activeRoute
                ? `Route: ${activeRoute.route_name} (${activeRoute.start_location} → ${activeRoute.destination})`
                : 'Showing upcoming campus buses across all routes.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-card"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Status
          </button>
        </div>

        <ModeBanner mode={mode} />

        {/* Smart Recommendation Banner */}
        {recommendation?.recommended && (
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-teal-950/40 p-4 sm:p-5 shadow-card">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Smart Bus Recommendation
                </p>
                <p className="mt-1 text-sm font-medium text-emerald-950 dark:text-emerald-100 leading-relaxed">
                  {recommendation.explanation}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Filters Bar */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-card grid md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bus number, name, or route..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-10 pr-4 py-2 text-sm outline-none focus:border-teal-500"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={selectedRouteId}
              onChange={(e) => setSelectedRouteId(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm outline-none focus:border-teal-500"
            >
              <option value="">All Routes</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.route_number} — {r.route_name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 flex items-center gap-1 overflow-x-auto">
            {(['ALL', 'GREEN', 'YELLOW', 'RED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white dark:bg-teal-600'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Bus Cards Stack (Matches Home Screen.png visual hierarchy) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              College Buses{' '}
              <span className="ml-1.5 text-xs font-medium text-slate-400">
                ({buses.length} upcoming)
              </span>
            </h2>
            <p className="text-xs text-slate-400 hidden sm:block">
              Click any bus card for seat details & occupancy history
            </p>
          </div>

          {loading ? (
            <LoadingSpinner label="Fetching live bus occupancy..." />
          ) : buses.length === 0 ? (
            <EmptyState
              icon={BusIcon}
              title="No matching buses"
              description="Try clearing your search or selecting a different crowd filter or route."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('ALL');
                    setSelectedRouteId('');
                  }}
                  className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Show All Buses
                </button>
              }
            />
          ) : (
            <div className="grid gap-4">
              {buses.map((bus) => (
                <BusCard
                  key={bus.id}
                  bus={bus}
                  recommended={bus.id === recommendedId || Boolean(bus.is_recommended)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </StudentLayout>
  );
}
