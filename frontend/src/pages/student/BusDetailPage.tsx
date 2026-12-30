import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Armchair,
  Bus as BusIcon,
  Clock,
  MapPin,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StudentLayout } from '../../layouts/StudentLayout';
import { CrowdBadge, ModeBadge } from '../../components/CrowdBadge';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { busService, occupancyService } from '../../services/api';
import type { Bus, Occupancy } from '../../types';
import { formatRelativeTime } from '../../utils/format';

export function BusDetailPage() {
  const { id } = useParams();
  const [bus, setBus] = useState<Bus | null>(null);
  const [history, setHistory] = useState<Occupancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const busId = Number(id);
    if (!busId) return;
    setLoading(true);
    Promise.all([busService.get(busId), occupancyService.history(busId, 36)])
      .then(([b, h]) => {
        setBus(b);
        setHistory(h);
      })
      .catch(() => setError('Unable to load bus details.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <StudentLayout>
        <LoadingSpinner label="Loading bus details..." />
      </StudentLayout>
    );
  }

  if (error || !bus) {
    return (
      <StudentLayout>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {error || 'Bus not found.'}
          <Link to="/student" className="ml-3 underline font-semibold">
            Back to Dashboard
          </Link>
        </div>
      </StudentLayout>
    );
  }

  const occ = bus.latest_occupancy;
  const chartData = history.map((h) => ({
    time: new Date(h.recorded_at).toLocaleTimeString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    occupancy: h.occupancy_percentage,
    passengers: h.passenger_count,
  }));

  return (
    <StudentLayout>
      <div className="space-y-6">
        <Link
          to="/student"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-teal-600"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Bus List
        </Link>

        {/* Bus Header Card */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-card">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                <BusIcon className="h-7 w-7" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    Bus {bus.bus_number} – {bus.bus_name}
                  </h1>
                  {occ && <ModeBadge mode={occ.detection_mode} />}
                </div>
                <p className="text-sm text-slate-500 mt-0.5">
                  Reg: {bus.registration_number} ·{' '}
                  {bus.route ? `${bus.route.route_number} (${bus.route.route_name})` : 'Unassigned'}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-start md:items-end gap-2">
              {occ && <CrowdBadge status={occ.crowd_status} />}
              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Updated {formatRelativeTime(occ?.recorded_at)}
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4">
              <p className="text-xs font-medium text-slate-500">Est. Arrival</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {bus.estimated_arrival_minutes} min
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4">
              <p className="text-xs font-medium text-slate-500">Seating Capacity</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {bus.capacity}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4">
              <p className="text-xs font-medium text-slate-500 flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> Passengers
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {occ?.passenger_count ?? '—'}{' '}
                <span className="text-sm font-medium text-slate-400">
                  ({occ?.occupancy_percentage ?? 0}%)
                </span>
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 p-4">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <Armchair className="h-3.5 w-3.5" /> Est. Available Seats
              </p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-800 dark:text-emerald-200">
                {occ?.available_seats ?? 0}
              </p>
            </div>
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 p-4">
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-1">
                <UserRound className="h-3.5 w-3.5" /> Est. Standing
              </p>
              <p className="mt-1 text-2xl font-extrabold text-rose-800 dark:text-rose-200">
                {occ?.standing_passengers ?? 0}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-6 text-xs text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-4">
            <span>
              Driver: <strong className="text-slate-800 dark:text-slate-200">{bus.driver_name || 'Assigned at depot'}</strong>
            </span>
            {occ?.confidence != null && (
              <span>
                Detection Confidence: <strong className="text-slate-800 dark:text-slate-200">{Math.round(occ.confidence * 100)}%</strong>
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400">
              <ShieldCheck className="h-3.5 w-3.5" /> Anonymous count only · No face tracking
            </span>
          </div>
        </div>

        {/* Occupancy History Chart */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-card">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Occupancy History (%)
            </h2>
            <p className="text-xs text-slate-500">
              Recent crowd trends for Bus {bus.bus_number} ({occ?.detection_mode || 'DEMO'} data)
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="occGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D9488" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="time" tick={{ fontSize: 11 }} minTickGap={30} />
                <YAxis unit="%" domain={[0, 'dataMax + 15']} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="occupancy"
                  name="Occupancy %"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  fill="url(#occGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Route Stops Timeline */}
        {bus.route?.stops && bus.route.stops.length > 0 && (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-card">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-teal-600" />
              Route Stops — {bus.route.route_name}
            </h2>
            <div className="space-y-3">
              {bus.route.stops.map((stop, idx) => (
                <div key={stop.id} className="flex items-center gap-4">
                  <div className="flex flex-col items-center">
                    <span className="h-3.5 w-3.5 rounded-full bg-teal-600 ring-4 ring-teal-50 dark:ring-teal-950" />
                    {idx < bus.route!.stops!.length - 1 && (
                      <span className="w-0.5 h-6 bg-slate-200 dark:bg-slate-700" />
                    )}
                  </div>
                  <div className="flex-1 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {stop.stop_name}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      +{stop.estimated_time}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </StudentLayout>
  );
}
