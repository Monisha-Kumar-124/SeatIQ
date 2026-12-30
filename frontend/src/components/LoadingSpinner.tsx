import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-500 dark:text-slate-400">
      <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
