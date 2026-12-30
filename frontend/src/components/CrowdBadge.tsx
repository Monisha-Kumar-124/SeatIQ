import { Armchair, UserRound, Users } from 'lucide-react';
import type { CrowdStatus, DetectionMode } from '../types';

export function CrowdBadge({
  status,
  compact = false,
}: {
  status: CrowdStatus;
  compact?: boolean;
}) {
  if (status === 'GREEN') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-emerald-600 text-white">
          <Armchair className="h-3.5 w-3.5" />
        </span>
        {compact ? 'Seats Available' : 'GREEN – Seats Available'}
      </span>
    );
  }
  if (status === 'YELLOW') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-amber-500 text-white">
          <UserRound className="h-3.5 w-3.5" />
        </span>
        {compact ? 'Standing Space Only' : 'YELLOW – Standing Space Only'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300">
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-rose-600 text-white">
        <Users className="h-3.5 w-3.5" />
      </span>
      {compact ? 'Fully Crowded' : 'RED – Fully Crowded'}
    </span>
  );
}

export function ModeBadge({ mode }: { mode: DetectionMode | string }) {
  const isAI = mode === 'AI';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
        isAI
          ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-800'
          : 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${isAI ? 'bg-teal-500 animate-pulse' : 'bg-slate-400'}`}
      />
      {isAI ? 'AI MODE' : 'DEMO MODE'}
    </span>
  );
}
