import { useEffect, useState } from 'react';
import { MapPin, Clock, Sparkles } from 'lucide-react';
import { StudentLayout } from '../../layouts/StudentLayout';
import { BusCard } from '../../components/BusCard';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { busService, occupancyService, routeService } from '../../services/api';
import type { Bus, BusRoute, RecommendationResponse } from '../../types';

export function RoutesPage() {
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [rec, setRec] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    routeService
      .list(false)
      .then((res) => {
        setRoutes(res.routes);
        if (res.routes.length > 0) setSelectedId(res.routes[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    Promise.all([
      busService.list({ route_id: selectedId, sort_by: 'arrival' }),
      occupancyService.recommendations(selectedId),
    ]).then(([bRes, rRes]) => {
      setBuses(bRes.buses);
      setRec(rRes);
    });
  }, [selectedId]);

  const activeRoute = routes.find((r) => r.id === selectedId);

  return (
    <StudentLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            College Bus Routes
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Select a route to inspect stops, timings, and compare upcoming bus occupancy.
          </p>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading routes..." />
        ) : (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Routes List */}
            <div className="lg:col-span-4 space-y-3">
              {routes.map((route) => {
                const isSelected = route.id === selectedId;
                return (
                  <button
                    key={route.id}
                    type="button"
                    onClick={() => setSelectedId(route.id)}
                    className={`w-full text-left rounded-2xl border p-4 transition-all ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-950/40 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-slate-900 dark:bg-teal-600 px-2 py-0.5 text-[11px] font-bold text-white">
                        {route.route_number}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {route.bus_count} buses · {route.stop_count} stops
                      </span>
                    </div>
                    <h3 className="mt-2 font-bold text-slate-900 dark:text-white">
                      {route.route_name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {route.start_location} → {route.destination}
                    </p>
                    <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-teal-700 dark:text-teal-400">
                      <Clock className="h-3 w-3" /> {route.schedule_summary}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Selected Route Comparison */}
            <div className="lg:col-span-8 space-y-5">
              {activeRoute && (
                <>
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {activeRoute.route_number} — {activeRoute.route_name}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-teal-600" />
                      {activeRoute.start_location} to {activeRoute.destination}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {activeRoute.stops.map((s) => (
                        <span
                          key={s.id}
                          className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1 text-xs font-medium"
                        >
                          {s.stop_order}. {s.stop_name}{' '}
                          <span className="text-slate-400">({s.estimated_time})</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {rec?.explanation && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-800 p-4 text-sm text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
                      <Sparkles className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                      <span>{rec.explanation}</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                      Upcoming Buses on {activeRoute.route_number}
                    </h3>
                    {buses.map((bus) => (
                      <BusCard
                        key={bus.id}
                        bus={bus}
                        recommended={bus.id === rec?.recommended?.id}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </StudentLayout>
  );
}
