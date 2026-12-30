import { useNavigate } from 'react-router-dom';
import { Check, Clock, ShieldOff } from 'lucide-react';
import type { Bus } from '../types';
import { CrowdBadge, ModeBadge } from './CrowdBadge';
import { formatRelativeTime } from '../utils/format';

export function BusCard({
  bus,
  recommended = false,
  onClick,
}: {
  bus: Bus;
  recommended?: boolean;
  onClick?: () => void;
}) {
  const navigate = useNavigate();
  const occ = bus.latest_occupancy;
  const status = occ?.crowd_status ?? 'GREEN';
  const pct = occ?.occupancy_percentage ?? 0;

  const leftPanelBg =
    status === 'GREEN'
      ? 'bg-emerald-100/80 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-100'
      : status === 'YELLOW'
      ? 'bg-amber-100/90 text-amber-950 dark:bg-amber-950/60 dark:text-amber-100'
      : 'bg-rose-100/90 text-rose-950 dark:bg-rose-950/60 dark:text-rose-100';

  const cardBorder = recommended
    ? 'border-emerald-400 ring-1 ring-emerald-300/60 shadow-soft'
    : 'border-slate-200/90 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-700';

  const barColor =
    status === 'GREEN' ? 'bg-emerald-500' : status === 'YELLOW' ? 'bg-amber-500' : 'bg-rose-500';

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      navigate(`/student/buses/${bus.id}`);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`group relative w-full text-left overflow-visible rounded-2xl border bg-white dark:bg-slate-900 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft ${cardBorder}`}
    >
      {recommended && (
        <span className="absolute -top-2.5 right-4 z-10 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 shadow-sm">
          Best choice
        </span>
      )}

      <div className="relative flex overflow-hidden rounded-2xl">
        {/* Left Arrival Column (Matches Home Screen.png reference) */}
        <div
          className={`flex w-[92px] sm:w-[104px] shrink-0 flex-col items-center justify-center px-2 py-4 ${leftPanelBg}`}
        >
          <span className="text-[11px] font-medium opacity-75">Arrival:</span>
          <span className="mt-0.5 text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">
            {bus.estimated_arrival_minutes} min
          </span>
        </div>

        {/* Right Body */}
        <div
          className={`flex flex-1 min-w-0 flex-col justify-between gap-2.5 p-3.5 sm:p-4 ${
            recommended ? 'pr-14 sm:pr-14' : ''
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                  Bus {bus.bus_number} – {bus.bus_name}
                </h3>
                {occ && <ModeBadge mode={occ.detection_mode} />}
              </div>
              {bus.route && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {bus.route.route_number} · {bus.route.route_name}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {occ ? (
              <CrowdBadge status={status} compact />
            ) : (
              <span className="text-xs text-slate-400">No occupancy data yet</span>
            )}
            {bus.camera && bus.camera.connection_status !== 'ONLINE' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                <ShieldOff className="h-3 w-3" /> Cam Offline
              </span>
            )}
          </div>

          {occ && (
            <div className="space-y-1.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                  style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  <strong className="text-slate-900 dark:text-white">
                    {occ.passenger_count}/{occ.capacity}
                  </strong>{' '}
                  passengers ({pct.toFixed(0)}%)
                  {occ.available_seats > 0 ? (
                    <span className="ml-2 font-medium text-emerald-700 dark:text-emerald-400">
                      · {occ.available_seats} est. seats left
                    </span>
                  ) : occ.standing_passengers > 0 ? (
                    <span className="ml-2 font-medium text-rose-600 dark:text-rose-400">
                      · {occ.standing_passengers} standing
                    </span>
                  ) : (
                    <span className="ml-2 font-medium text-amber-700 dark:text-amber-400">
                      · Seats full
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Clock className="h-3 w-3" />
                  {formatRelativeTime(occ.recorded_at)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Diagonal emerald corner check ribbon for recommended bus */}
        {recommended && (
          <div className="pointer-events-none absolute bottom-0 right-0 h-11 w-11 bg-emerald-500 corner-check flex items-end justify-end p-1.5">
            <Check className="h-4 w-4 text-white stroke-[3]" />
          </div>
        )}
      </div>
    </button>
  );
}
