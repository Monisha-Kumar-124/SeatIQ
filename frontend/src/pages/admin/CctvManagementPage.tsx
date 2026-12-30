import React, { useEffect, useState } from 'react';
import {
  Activity,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Square,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { Modal } from '../../components/Modal';
import { ModeBadge } from '../../components/CrowdBadge';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { busService, cameraService } from '../../services/api';
import type { Bus, CameraInfo } from '../../types';
import { extractErrorMessage, formatRelativeTime } from '../../utils/format';

export function CctvManagementPage() {
  const [cameras, setCameras] = useState<CameraInfo[]>([]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CameraInfo | null>(null);
  const [form, setForm] = useState({
    camera_code: '',
    camera_name: '',
    bus_id: '',
    source_type: 'DEMO',
    source_reference: '',
    detection_mode: 'DEMO',
  });

  const notify = (msg: string, ok = true) => {
    setToast({ msg, ok });
    window.setTimeout(() => setToast(null), 4500);
  };

  const load = async () => {
    try {
      const [cRes, bRes] = await Promise.all([cameraService.list(), busService.list()]);
      setCameras(cRes.cameras);
      setBuses(bRes.buses);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAction = async (cam: CameraInfo, action: 'start' | 'stop' | 'restart' | 'test') => {
    try {
      if (action === 'test') {
        const res = await cameraService.test(cam.id);
        notify(`${cam.camera_code}: ${res.message}`, res.reachable);
      } else {
        await cameraService[action](cam.id);
        notify(`${cam.camera_code} ${action} command executed.`);
      }
      await load();
    } catch (err) {
      notify(extractErrorMessage(err), false);
    }
  };

  const openEdit = (cam: CameraInfo) => {
    setEditing(cam);
    setForm({
      camera_code: cam.camera_code,
      camera_name: cam.camera_name,
      bus_id: cam.bus_id ? String(cam.bus_id) : '',
      source_type: cam.source_type || 'DEMO',
      source_reference: '',
      detection_mode: cam.detection_mode,
    });
    setModalOpen(true);
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      camera_code: '',
      camera_name: '',
      bus_id: '',
      source_type: 'DEMO',
      source_reference: '',
      detection_mode: 'DEMO',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        bus_id: form.bus_id ? Number(form.bus_id) : null,
        source_reference: form.source_reference.trim() || undefined,
      };
      if (editing) {
        await cameraService.update(editing.id, payload);
        notify(`Updated ${editing.camera_code}.`);
      } else {
        await cameraService.create(payload);
        notify('Camera added.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      notify(extractErrorMessage(err), false);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              CCTV Camera Management
            </h1>
            <p className="text-sm text-slate-500">
              Monitor camera connectivity, start/stop passenger detection, and test streams safely.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" /> Add Camera
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 dark:bg-teal-950/30 dark:border-teal-800 px-4 py-2.5 text-xs text-teal-900 dark:text-teal-200">
          <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600" />
          Camera credentials embedded in RTSP/HTTP URLs are automatically masked (
          <code>***:***</code>) and never sent to the browser.
        </div>

        {toast && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              toast.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {toast.msg}
          </div>
        )}

        {loading ? (
          <LoadingSpinner />
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Camera</th>
                  <th className="px-4 py-3">Bus</th>
                  <th className="px-4 py-3">Source (Masked)</th>
                  <th className="px-4 py-3">Connection</th>
                  <th className="px-4 py-3">Processing</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Last Frame</th>
                  <th className="px-4 py-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {cameras.map((cam) => {
                  const online = cam.connection_status === 'ONLINE';
                  return (
                    <tr key={cam.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3">
                        <div className="font-bold">{cam.camera_code}</div>
                        <div className="text-xs text-slate-500">{cam.camera_name}</div>
                        {cam.last_error && (
                          <p className="text-[11px] text-rose-600 mt-0.5 max-w-xs truncate" title={cam.last_error}>
                            {cam.last_error}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        {cam.bus_number ? `Bus ${cam.bus_number}` : 'Unassigned'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[11px] font-semibold text-slate-500">{cam.source_type}</div>
                        <code className="text-[11px] text-slate-600 dark:text-slate-300">
                          {cam.source_reference_masked || '—'}
                        </code>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            online
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                          {cam.connection_status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            cam.processing_status === 'RUNNING'
                              ? 'bg-teal-50 text-teal-700'
                              : cam.processing_status === 'ERROR'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {cam.processing_status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <ModeBadge mode={cam.detection_mode} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {formatRelativeTime(cam.last_frame_at)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => handleAction(cam, 'start')}
                          title="Start processing"
                          className="inline-flex rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                        >
                          <Play className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAction(cam, 'stop')}
                          title="Stop processing"
                          className="inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        >
                          <Square className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAction(cam, 'restart')}
                          title="Restart"
                          className="inline-flex rounded-lg p-1.5 text-sky-600 hover:bg-sky-50"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAction(cam, 'test')}
                          title="Test connection"
                          className="inline-flex rounded-lg p-1.5 text-amber-600 hover:bg-amber-50"
                        >
                          <Activity className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(cam)}
                          title="Configure"
                          className="inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editing ? `Configure ${editing.camera_code}` : 'Add CCTV Camera'}
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Camera Code *</label>
                <input
                  required
                  disabled={Boolean(editing)}
                  value={form.camera_code}
                  onChange={(e) => setForm({ ...form, camera_code: e.target.value })}
                  placeholder="CAM-105E"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Camera Name *</label>
                <input
                  required
                  value={form.camera_name}
                  onChange={(e) => setForm({ ...form, camera_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Associated Bus</label>
                <select
                  value={form.bus_id}
                  onChange={(e) => setForm({ ...form, bus_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {buses.map((b) => (
                    <option key={b.id} value={b.id}>
                      Bus {b.bus_number} — {b.bus_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Source Type</label>
                <select
                  value={form.source_type}
                  onChange={(e) => setForm({ ...form, source_type: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="DEMO">DEMO</option>
                  <option value="RTSP">RTSP</option>
                  <option value="HTTP">HTTP</option>
                  <option value="VIDEO_FILE">VIDEO_FILE</option>
                  <option value="WEBCAM">WEBCAM</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Stream Reference {editing ? '(leave blank to keep existing)' : ''}
              </label>
              <input
                value={form.source_reference}
                onChange={(e) => setForm({ ...form, source_reference: e.target.value })}
                placeholder="rtsp://user:pass@camera-ip:554/stream1"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Detection Mode</label>
              <select
                value={form.detection_mode}
                onChange={(e) => setForm({ ...form, detection_mode: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="DEMO">DEMO (Simulated)</option>
                <option value="AI">AI (OpenCV + YOLOv8)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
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
                Save Camera
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
}
