import { FlaskConical, Cpu } from 'lucide-react';
import type { DetectionMode } from '../types';

export function ModeBanner({ mode }: { mode: DetectionMode | string }) {
  const isAI = mode === 'AI';
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs ${
        isAI
          ? 'bg-teal-50/90 border-teal-200 text-teal-900 dark:bg-teal-950/40 dark:border-teal-800 dark:text-teal-200'
          : 'bg-amber-50/80 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200'
      }`}
    >
      <div className="flex items-center gap-2 font-medium">
        {isAI ? (
          <Cpu className="h-4 w-4 shrink-0 text-teal-600" />
        ) : (
          <FlaskConical className="h-4 w-4 shrink-0 text-amber-600" />
        )}
        <span>
          {isAI ? (
            <>
              <strong>AI MODE active:</strong> Occupancy counts are produced by the computer vision
              person-detection pipeline (no facial recognition or personal tracking).
            </>
          ) : (
            <>
              <strong>DEMO MODE active:</strong> Displayed bus occupancy readings are simulated
              demonstration data. Upload or connect a CCTV video source in AI Video Lab for real
              YOLOv8 person detection.
            </>
          )}
        </span>
      </div>
    </div>
  );
}
