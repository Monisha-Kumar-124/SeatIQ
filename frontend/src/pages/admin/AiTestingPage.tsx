import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Cpu,
  FlaskConical,
  Play,
  Sparkles,
  Upload,
  AlertTriangle,
  StopCircle,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminLayout } from '../../layouts/AdminLayout';
import { CrowdBadge, ModeBadge } from '../../components/CrowdBadge';
import { aiService, busService, resolveMediaUrl } from '../../services/api';
import type { Bus, VideoJob } from '../../types';
import { extractErrorMessage } from '../../utils/format';

export function AiTestingPage() {
  const [buses, setBuses] = useState<Bus[]>([]);
  const [detectorStatus, setDetectorStatus] = useState<
    Awaited<ReturnType<typeof aiService.status>>['detector'] | null
  >(null);
  const [jobs, setJobs] = useState<VideoJob[]>([]);
  const [selectedJob, setSelectedJob] = useState<VideoJob | null>(null);
  const [selectedBusId, setSelectedBusId] = useState<string>('');
  const [mode, setMode] = useState<'AI' | 'DEMO'>('AI');
  const [updateBus, setUpdateBus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Webcam state
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamResult, setWebcamResult] = useState<{
    annotated_image: string;
    passenger_count: number;
    capacity: number;
    occupancy_percentage: number;
    crowd_status: 'GREEN' | 'YELLOW' | 'RED';
    detector_backend: string;
    confidence: number | null;
    detection_mode: string;
  } | null>(null);

  const load = async () => {
    const [st, bRes] = await Promise.all([aiService.status(), busService.list()]);
    setDetectorStatus(st.detector);
    setJobs(st.recent_jobs);
    setBuses(bRes.buses);
    if (!selectedBusId && bRes.buses.length > 0) setSelectedBusId(String(bRes.buses[0].id));
    if (!selectedJob && st.recent_jobs.length > 0) setSelectedJob(st.recent_jobs[0]);
  };

  useEffect(() => {
    load().catch(() => {});
    return () => {
      stopWebcam();
    };
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await aiService.uploadVideo(
        file,
        selectedBusId ? Number(selectedBusId) : null,
        mode
      );
      setSelectedJob(res.job);
      setJobs((prev) => [res.job, ...prev]);
      setInfo(`Uploaded ${file.name}. Click "Run Passenger Detection" to analyze.`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleCreateSample = async () => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await aiService.createSampleVideo(
        selectedBusId ? Number(selectedBusId) : null,
        mode
      );
      setSelectedJob(res.job);
      setJobs((prev) => [res.job, ...prev]);
      setInfo('Generated sample synthetic bus CCTV MP4. Click "Run Passenger Detection" to test.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleProcess = async () => {
    if (!selectedJob) return;
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await aiService.processVideo({
        job_id: selectedJob.id,
        detection_mode: mode,
        bus_id: selectedBusId ? Number(selectedBusId) : null,
        update_bus: updateBus,
      });
      setSelectedJob(res.job);
      setJobs((prev) => prev.map((j) => (j.id === res.job.id ? res.job : j)));
      setInfo(
        `Processed ${res.job.frames_processed} sampled frames using ${res.job.detector_backend}.` +
          (updateBus ? ' Bus occupancy record updated.' : '')
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const startWebcam = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setWebcamActive(true);
    } catch {
      setError('Unable to access webcam. Please check browser camera permissions.');
    }
  };

  const stopWebcam = () => {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setWebcamActive(false);
  };

  const captureWebcamFrame = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const v = videoRef.current;
    const c = canvasRef.current;
    c.width = v.videoWidth || 640;
    c.height = v.videoHeight || 360;
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.8);
    setBusy(true);
    setError('');
    try {
      const bus = buses.find((b) => b.id === Number(selectedBusId));
      const res = await aiService.analyzeFrame({
        image: dataUrl,
        capacity: bus?.capacity || 50,
        detection_mode: mode,
      });
      setWebcamResult(res);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              AI Video Testing Lab
            </h1>
            <p className="text-sm text-slate-500">
              Upload bus CCTV footage, test the YOLOv8 passenger counter, inspect bounding boxes,
              and compare AI MODE vs DEMO MODE honestly.
            </p>
          </div>
          {detectorStatus && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 dark:bg-teal-950/40 dark:border-teal-800 px-3.5 py-2 text-xs">
              <div className="font-bold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5" />
                Detector: {detectorStatus.backend}
              </div>
              <p className="text-[11px] text-teal-700/80 dark:text-teal-400">
                Weights: {detectorStatus.weights_present ? 'yolov8n.pt loaded' : 'Auto-download / HOG fallback'}
              </p>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {info}
          </div>
        )}

        {/* Controls Panel */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card grid lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold mb-1">Target Bus (for capacity)</label>
            <select
              value={selectedBusId}
              onChange={(e) => setSelectedBusId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            >
              {buses.map((b) => (
                <option key={b.id} value={b.id}>
                  Bus {b.bus_number} ({b.capacity} seats)
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold mb-1">Detection Mode</label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setMode('AI')}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold ${
                  mode === 'AI' ? 'bg-teal-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Cpu className="h-3.5 w-3.5" /> AI MODE
              </button>
              <button
                type="button"
                onClick={() => setMode('DEMO')}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold ${
                  mode === 'DEMO' ? 'bg-amber-500 text-white shadow' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" /> DEMO
              </button>
            </div>
          </div>
          <div className="lg:col-span-6 flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/avi,video/quicktime,video/webm"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" /> Upload MP4
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleCreateSample}
              className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              <Sparkles className="h-4 w-4" /> Generate Sample Video
            </button>
            <button
              type="button"
              disabled={busy || !selectedJob}
              onClick={handleProcess}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              <Play className="h-4 w-4" /> {busy ? 'Processing...' : 'Run Passenger Detection'}
            </button>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 ml-1">
              <input
                type="checkbox"
                checked={updateBus}
                onChange={(e) => setUpdateBus(e.target.checked)}
                className="accent-teal-600"
              />
              Publish to bus
            </label>
          </div>
        </div>

        {/* Detection Results Grid */}
        {selectedJob && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-base">{selectedJob.original_filename}</h2>
                  <p className="text-xs text-slate-400">
                    Status: {selectedJob.status} · Engine: {selectedJob.detector_backend || 'Pending'}
                  </p>
                </div>
                <ModeBadge mode={selectedJob.detection_mode} />
              </div>

              {selectedJob.preview_frame_url ? (
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
                  <img
                    src={resolveMediaUrl(selectedJob.preview_frame_url)}
                    alt="Annotated CCTV detection frame with bounding boxes"
                    className="w-full object-contain max-h-96"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-xs text-slate-400">
                  Click &quot;Run Passenger Detection&quot; to generate annotated bounding-box preview.
                </div>
              )}

              {selectedJob.status === 'COMPLETED' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
                    <p className="text-[11px] text-slate-500">Latest Count</p>
                    <p className="text-xl font-extrabold">{selectedJob.latest_passenger_count}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
                    <p className="text-[11px] text-slate-500">Peak Count</p>
                    <p className="text-xl font-extrabold">{selectedJob.peak_passenger_count}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
                    <p className="text-[11px] text-slate-500">Occupancy</p>
                    <p className="text-xl font-extrabold">
                      {selectedJob.occupancy_percentage ?? 0}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
                    <p className="text-[11px] text-slate-500">Avg Confidence</p>
                    <p className="text-xl font-extrabold">
                      {selectedJob.average_confidence != null
                        ? `${Math.round(selectedJob.average_confidence * 100)}%`
                        : 'N/A'}
                    </p>
                  </div>
                </div>
              )}

              {selectedJob.crowd_status && (
                <div className="flex items-center justify-between pt-1">
                  <CrowdBadge status={selectedJob.crowd_status} />
                  {selectedJob.annotated_video_url && (
                    <a
                      href={resolveMediaUrl(selectedJob.annotated_video_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-teal-600 hover:underline"
                    >
                      Download Annotated MP4 →
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-5">
              {/* Frame Count Chart */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card">
                <h3 className="font-bold text-sm mb-3">Passenger Count Over Sampled Frames</h3>
                {selectedJob.frame_metrics.length > 0 ? (
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={selectedJob.frame_metrics}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="timestamp_sec" unit="s" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="raw_count" name="Raw" stroke="#94A3B8" strokeDasharray="4 4" />
                        <Line type="monotone" dataKey="smoothed_count" name="Smoothed" stroke="#0D9488" strokeWidth={2.5} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    No frame metrics recorded yet.
                  </p>
                )}
              </div>

              {/* Recent Jobs */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card">
                <h3 className="font-bold text-sm mb-3">Recent Testing Jobs</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {jobs.map((j) => (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => setSelectedJob(j)}
                      className={`w-full text-left rounded-xl border p-2.5 text-xs transition-colors ${
                        selectedJob.id === j.id
                          ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span className="truncate">{j.original_filename}</span>
                        <ModeBadge mode={j.detection_mode} />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {j.status} · {j.latest_passenger_count ?? '—'} pax · {j.detector_backend || 'queued'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Webcam Testing Panel */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-base flex items-center gap-2">
                <Camera className="h-4 w-4 text-teal-600" /> Live Webcam Frame Test
              </h2>
              <p className="text-xs text-slate-500">
                Capture a single frame from your webcam to verify anonymous person detection.
              </p>
            </div>
            <div className="flex gap-2">
              {!webcamActive ? (
                <button
                  type="button"
                  onClick={startWebcam}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
                >
                  Start Webcam
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={captureWebcamFrame}
                    className="rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Detect Frame
                  </button>
                  <button
                    type="button"
                    onClick={stopWebcam}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700"
                  >
                    <StopCircle className="h-3.5 w-3.5" /> Stop
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <video ref={videoRef} className="w-full rounded-xl bg-slate-950 aspect-video object-cover" muted />
            <canvas ref={canvasRef} className="hidden" />
            {webcamResult ? (
              <div className="space-y-2">
                <img
                  src={webcamResult.annotated_image}
                  alt="Annotated webcam result"
                  className="w-full rounded-xl border border-slate-200"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <CrowdBadge status={webcamResult.crowd_status} compact />
                  <span className="font-semibold">
                    {webcamResult.passenger_count}/{webcamResult.capacity} ({webcamResult.occupancy_percentage}%) · {webcamResult.detector_backend}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-6 text-xs text-slate-400">
                Captured annotated frame will appear here.
              </div>
            )}
          </div>
        </div>

        {/* Limitations Disclaimer */}
        {detectorStatus && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-900 p-5 text-xs text-amber-900 dark:text-amber-200 space-y-2">
            <h3 className="font-bold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> Real-World Computer Vision Limitations & Licensing
            </h3>
            <ul className="list-disc pl-5 space-y-1">
              {detectorStatus.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <p className="pt-1 opacity-80">{detectorStatus.license_note}</p>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
