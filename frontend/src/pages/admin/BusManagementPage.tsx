import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { Modal } from '../../components/Modal';
import { CrowdBadge } from '../../components/CrowdBadge';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { busService, routeService } from '../../services/api';
import type { Bus, BusRoute } from '../../types';
import { extractErrorMessage } from '../../utils/format';

const EMPTY_FORM = {
  bus_number: '',
  bus_name: '',
  registration_number: '',
  capacity: 50,
  route_id: '',
  driver_name: '',
  driver_contact: '',
  estimated_arrival_minutes: 5,
  status: 'ACTIVE',
  camera_source_type: 'DEMO',
  camera_source_reference: '',
};

export function BusManagementPage() {
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Bus | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [bRes, rRes] = await Promise.all([
        busService.list({ sort_by: 'number' }),
        routeService.list(false),
      ]);
      setBuses(bRes.buses);
      setRoutes(rRes.routes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, route_id: routes[0]?.id ? String(routes[0].id) : '' });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (bus: Bus) => {
    setEditing(bus);
    setForm({
      bus_number: bus.bus_number,
      bus_name: bus.bus_name,
      registration_number: bus.registration_number,
      capacity: bus.capacity,
      route_id: bus.route_id ? String(bus.route_id) : '',
      driver_name: bus.driver_name || '',
      driver_contact: bus.driver_contact || '',
      estimated_arrival_minutes: bus.estimated_arrival_minutes,
      status: bus.status,
      camera_source_type: bus.camera?.source_type || 'DEMO',
      camera_source_reference: '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        bus_number: form.bus_number.trim(),
        bus_name: form.bus_name.trim(),
        registration_number: form.registration_number.trim(),
        capacity: Number(form.capacity),
        route_id: form.route_id ? Number(form.route_id) : null,
        driver_name: form.driver_name.trim(),
        driver_contact: form.driver_contact.trim(),
        estimated_arrival_minutes: Number(form.estimated_arrival_minutes),
        status: form.status,
        ...(editing
          ? {}
          : {
              camera_source_type: form.camera_source_type,
              camera_source_reference: form.camera_source_reference.trim() || undefined,
            }),
      };
      if (editing) {
        await busService.update(editing.id, payload);
      } else {
        await busService.create(payload);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (bus: Bus) => {
    if (!window.confirm(`Delete Bus ${bus.bus_number} (${bus.bus_name})?`)) return;
    await busService.remove(bus.id);
    await load();
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Bus Management
            </h1>
            <p className="text-sm text-slate-500">
              Add, edit, assign routes, configure seating capacity, and remove campus buses.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" /> Add Bus
          </button>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Bus #</th>
                  <th className="px-4 py-3">Name & Reg</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Capacity</th>
                  <th className="px-4 py-3">ETA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Crowd</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {buses.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-bold">{b.bus_number}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{b.bus_name}</div>
                      <div className="text-xs text-slate-400">{b.registration_number}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {b.route ? `${b.route.route_number} — ${b.route.route_name}` : 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">{b.capacity} seats</td>
                    <td className="px-4 py-3 text-xs">{b.estimated_arrival_minutes} min</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          b.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {b.latest_occupancy ? (
                        <CrowdBadge status={b.latest_occupancy.crowd_status} compact />
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        className="inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700"
                        title="Edit bus"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(b)}
                        className="inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete bus"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editing ? `Edit Bus ${editing.bus_number}` : 'Add New Bus'}
        >
          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Bus Number *</label>
                <input
                  required
                  value={form.bus_number}
                  onChange={(e) => setForm({ ...form, bus_number: e.target.value })}
                  placeholder="105E"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Bus Name *</label>
                <input
                  required
                  value={form.bus_name}
                  onChange={(e) => setForm({ ...form, bus_name: e.target.value })}
                  placeholder="City Shuttle"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Registration # *</label>
                <input
                  required
                  value={form.registration_number}
                  onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                  placeholder="KA-01-SQ-1055"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Assigned Route</label>
                <select
                  value={form.route_id}
                  onChange={(e) => setForm({ ...form, route_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.route_number} — {r.route_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Capacity</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  required
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ETA (min)</label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  required
                  value={form.estimated_arrival_minutes}
                  onChange={(e) =>
                    setForm({ ...form, estimated_arrival_minutes: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Driver Name</label>
                <input
                  value={form.driver_name}
                  onChange={(e) => setForm({ ...form, driver_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Driver Contact (Admin Only)</label>
                <input
                  value={form.driver_contact}
                  onChange={(e) => setForm({ ...form, driver_contact: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            {!editing && (
              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold mb-1">Initial CCTV Source</label>
                  <select
                    value={form.camera_source_type}
                    onChange={(e) => setForm({ ...form, camera_source_type: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    <option value="DEMO">DEMO (Simulated)</option>
                    <option value="RTSP">RTSP Stream</option>
                    <option value="HTTP">HTTP Stream</option>
                    <option value="VIDEO_FILE">Video File</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Source Ref (optional)</label>
                  <input
                    value={form.camera_source_reference}
                    onChange={(e) => setForm({ ...form, camera_source_reference: e.target.value })}
                    placeholder="Masked on API output"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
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
                disabled={saving}
                className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Bus'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
}
