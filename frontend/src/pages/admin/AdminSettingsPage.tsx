import React, { useEffect, useState } from 'react';
import { CheckCircle2, Server } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { adminService } from '../../services/api';
import type { SystemSettings } from '../../types';
import { extractErrorMessage } from '../../utils/format';

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [health, setHealth] = useState<Awaited<ReturnType<typeof adminService.health>> | null>(
    null
  );
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([adminService.getSettings(), adminService.health()]).then(([s, h]) => {
      setSettings(s);
      setHealth(h);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const res = await adminService.updateSettings({
        green_max_pct: Number(settings.green_max_pct),
        yellow_max_pct: Number(settings.yellow_max_pct),
        default_mode: settings.default_mode,
        confidence_threshold: Number(settings.confidence_threshold),
        smoothing_window: Number(settings.smoothing_window),
        frame_interval_seconds: Number(settings.frame_interval_seconds),
        stale_after_minutes: Number(settings.stale_after_minutes),
      });
      setSettings(res.settings);
      setMsg(res.message);
    } catch (error) {
      setErr(extractErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <AdminLayout>
        <LoadingSpinner />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            System Settings & Health
          </h1>
          <p className="text-sm text-slate-500">
            Configure occupancy classification thresholds, AI parameters, and default mode.
          </p>
        </div>

        {health && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card grid sm:grid-cols-4 gap-4">
            <div className="flex items-center gap-2.5">
              <Server className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-[11px] text-slate-500">API Status</p>
                <p className="text-sm font-bold uppercase text-emerald-700">{health.status}</p>
              </div>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Database</p>
              <p className="text-sm font-bold capitalize">{health.database}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Cameras Online</p>
              <p className="text-sm font-bold">
                {health.cameras_online} / {health.cameras_total}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Occupancy Records</p>
              <p className="text-sm font-bold">{health.occupancy_records}</p>
            </div>
          </div>
        )}

        {msg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {err}
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-card space-y-5"
        >
          <h2 className="text-base font-bold">Crowd Classification Thresholds</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                GREEN Max Occupancy (%)
              </label>
              <input
                type="number"
                step="1"
                value={settings.green_max_pct}
                onChange={(e) =>
                  setSettings({ ...settings, green_max_pct: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
              <p className="text-[11px] text-slate-400 mt-1">Default: 70% (Seats Available)</p>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                YELLOW Max Occupancy (%)
              </label>
              <input
                type="number"
                step="1"
                value={settings.yellow_max_pct}
                onChange={(e) =>
                  setSettings({ ...settings, yellow_max_pct: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Default: 100% (Above = RED Fully Crowded)
              </p>
            </div>
          </div>

          <h2 className="text-base font-bold pt-2 border-t border-slate-100 dark:border-slate-800">
            AI Detection Parameters
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Default Operating Mode</label>
              <select
                value={settings.default_mode}
                onChange={(e) =>
                  setSettings({ ...settings, default_mode: e.target.value as 'DEMO' | 'AI' })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
              >
                <option value="DEMO">DEMO MODE (Simulated data)</option>
                <option value="AI">AI MODE (Real CCTV / YOLOv8)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Confidence Threshold (0.05 – 0.99)
              </label>
              <input
                type="number"
                step="0.05"
                min="0.05"
                max="0.99"
                value={settings.confidence_threshold}
                onChange={(e) =>
                  setSettings({ ...settings, confidence_threshold: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Smoothing Window (frames)</label>
              <input
                type="number"
                min="1"
                max="30"
                value={settings.smoothing_window}
                onChange={(e) =>
                  setSettings({ ...settings, smoothing_window: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Frame Sampling Interval (seconds)
              </label>
              <input
                type="number"
                step="0.2"
                min="0.2"
                max="30"
                value={settings.frame_interval_seconds}
                onChange={(e) =>
                  setSettings({ ...settings, frame_interval_seconds: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save System Settings'}
          </button>
        </form>
      </div>
    </AdminLayout>
  );
}
