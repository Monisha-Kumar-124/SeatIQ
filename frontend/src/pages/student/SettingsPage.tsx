import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCircle2, Moon, ShieldCheck, Sun } from 'lucide-react';
import { StudentLayout } from '../../layouts/StudentLayout';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { authService } from '../../services/api';
import { extractErrorMessage } from '../../utils/format';

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const [prefs, setPrefs] = useState(
    user?.notification_preferences || {
      approaching_bus: true,
      seats_available: true,
      crowded_alerts: true,
      stale_data_alerts: true,
      camera_offline_alerts: false,
    }
  );
  const [pwForm, setPwForm] = useState({ current: '', next: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const savePrefs = async () => {
    setMsg('');
    setErr('');
    try {
      const res = await authService.updateMe({
        notification_preferences: prefs,
        theme_preference: theme,
      });
      setUser(res.user);
      setMsg('Preferences saved.');
    } catch (e) {
      setErr(extractErrorMessage(e));
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await authService.changePassword(pwForm.current, pwForm.next);
      setPwForm({ current: '', next: '' });
      setMsg(res.message);
    } catch (error) {
      setErr(extractErrorMessage(error));
    }
  };

  return (
    <StudentLayout>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Settings</h1>
          <p className="text-sm text-slate-500">
            Configure notifications, appearance, account security, and privacy info.
          </p>
        </div>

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

        {/* Notification Preferences */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-card space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Bell className="h-4 w-4 text-teal-600" /> In-App Notification Preferences
          </h2>
          {[
            ['approaching_bus', 'Selected bus is approaching'],
            ['seats_available', 'Seats become available on next bus'],
            ['crowded_alerts', 'Selected bus becomes fully crowded'],
            ['stale_data_alerts', 'Bus occupancy data has not updated recently'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-3 text-sm cursor-pointer">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[key as keyof typeof prefs])}
                onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })}
                className="h-4 w-4 accent-teal-600"
              />
            </label>
          ))}
          <button
            type="button"
            onClick={savePrefs}
            className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            Save Preferences
          </button>
        </div>

        {/* Theme */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-card">
          <h2 className="text-base font-bold mb-3">Appearance</h2>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold ${
                theme === 'light'
                  ? 'border-teal-500 bg-teal-50 text-teal-700'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <Sun className="h-4 w-4" /> Light
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold ${
                theme === 'dark'
                  ? 'border-teal-500 bg-teal-950 text-teal-300'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <Moon className="h-4 w-4" /> Dark
            </button>
          </div>
        </div>

        {/* Password */}
        <form
          onSubmit={changePassword}
          className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-card space-y-4"
        >
          <h2 className="text-base font-bold">Change Password</h2>
          <input
            type="password"
            required
            placeholder="Current password"
            value={pwForm.current}
            onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="New password (min 6 chars)"
            value={pwForm.next}
            onChange={(e) => setPwForm({ ...pwForm, next: e.target.value })}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 dark:bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            Update Password
          </button>
        </form>

        {/* Privacy & About */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-card flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-600" /> About SeatIQ & Privacy
            </h2>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              SeatIQ — Standing Is Optional. Counts anonymous passengers only with zero facial
              recognition or personal tracking.
            </p>
          </div>
          <Link
            to="/privacy"
            className="shrink-0 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
          >
            Read Charter
          </Link>
        </div>
      </div>
    </StudentLayout>
  );
}
