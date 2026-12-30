import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { Modal } from '../../components/Modal';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { routeService } from '../../services/api';
import type { BusRoute } from '../../types';
import { extractErrorMessage } from '../../utils/format';

interface StopDraft {
  stop_name: string;
  estimated_time: string;
}

export function RouteManagementPage() {
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BusRoute | null>(null);
  const [form, setForm] = useState({
    route_number: '',
    route_name: '',
    start_location: '',
    destination: '',
    schedule_summary: 'Every 5–10 min during peak hours',
  });
  const [stops, setStops] = useState<StopDraft[]>([
    { stop_name: '', estimated_time: '0 min' },
  ]);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await routeService.list(true);
      setRoutes(res.routes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      route_number: '',
      route_name: '',
      start_location: '',
      destination: '',
      schedule_summary: 'Every 5–10 min during peak hours',
    });
    setStops([
      { stop_name: 'Main Campus Gate', estimated_time: '0 min' },
      { stop_name: '', estimated_time: '10 min' },
    ]);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (r: BusRoute) => {
    setEditing(r);
    setForm({
      route_number: r.route_number,
      route_name: r.route_name,
      start_location: r.start_location,
      destination: r.destination,
      schedule_summary: r.schedule_summary,
    });
    setStops(
      r.stops.length > 0
        ? r.stops.map((s) => ({ stop_name: s.stop_name, estimated_time: s.estimated_time }))
        : [{ stop_name: '', estimated_time: '0 min' }]
    );
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanStops = stops
      .filter((s) => s.stop_name.trim())
      .map((s, idx) => ({
        stop_name: s.stop_name.trim(),
        estimated_time: s.estimated_time.trim() || `${idx * 5} min`,
        stop_order: idx + 1,
      }));
    try {
      if (editing) {
        await routeService.update(editing.id, { ...form, stops: cleanStops });
      } else {
        await routeService.create({ ...form, stops: cleanStops });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDelete = async (r: BusRoute) => {
    if (!window.confirm(`Delete route ${r.route_number} (${r.route_name})?`)) return;
    await routeService.remove(r.id);
    await load();
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Route Management
            </h1>
            <p className="text-sm text-slate-500">
              Create campus routes, configure ordered stops, and manage bus schedules.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" /> Add Route
          </button>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {routes.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-lg bg-slate-900 dark:bg-teal-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      {r.route_number}
                    </span>
                    <h2 className="mt-2 text-lg font-bold">{r.route_name}</h2>
                    <p className="text-xs text-slate-500">
                      {r.start_location} → {r.destination}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(r)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {r.schedule_summary} · {r.bus_count} buses assigned
                </p>
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {r.stops.map((s) => (
                    <span
                      key={s.id}
                      className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px]"
                    >
                      {s.stop_order}. {s.stop_name} ({s.estimated_time})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editing ? `Edit Route ${editing.route_number}` : 'Create New Route'}
          maxWidth="max-w-xl"
        >
          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Route Number *</label>
                <input
                  required
                  value={form.route_number}
                  onChange={(e) => setForm({ ...form, route_number: e.target.value })}
                  placeholder="R-106"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Route Name *</label>
                <input
                  required
                  value={form.route_name}
                  onChange={(e) => setForm({ ...form, route_name: e.target.value })}
                  placeholder="Airport Link Express"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Start Location *</label>
                <input
                  required
                  value={form.start_location}
                  onChange={(e) => setForm({ ...form, start_location: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Destination *</label>
                <input
                  required
                  value={form.destination}
                  onChange={(e) => setForm({ ...form, destination: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Schedule Summary</label>
              <input
                value={form.schedule_summary}
                onChange={(e) => setForm({ ...form, schedule_summary: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Route Stops
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setStops([...stops, { stop_name: '', estimated_time: `${stops.length * 5} min` }])
                  }
                  className="text-xs font-semibold text-teal-600 hover:underline"
                >
                  + Add Stop
                </button>
              </div>
              {stops.map((s, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    placeholder={`Stop ${idx + 1} name`}
                    value={s.stop_name}
                    onChange={(e) =>
                      setStops(stops.map((x, i) => (i === idx ? { ...x, stop_name: e.target.value } : x)))
                    }
                    className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm"
                  />
                  <input
                    placeholder="10 min"
                    value={s.estimated_time}
                    onChange={(e) =>
                      setStops(
                        stops.map((x, i) => (i === idx ? { ...x, estimated_time: e.target.value } : x))
                      )
                    }
                    className="w-24 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setStops(stops.filter((_, i) => i !== idx))}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                {editing ? 'Save Route' : 'Create Route'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
}
