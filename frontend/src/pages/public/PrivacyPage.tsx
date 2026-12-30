import { Link } from 'react-router-dom';
import { ArrowLeft, EyeOff, Lock, ShieldCheck, Trash2, VideoOff } from 'lucide-react';
import { SeatIQLogo } from '../../components/SeatIQLogo';

export function PrivacyPage() {
  const principles = [
    {
      icon: EyeOff,
      title: 'No Facial Recognition',
      desc: 'SeatIQ detects only generic human bounding boxes (COCO class 0: person). No face embeddings, landmarks, or identities are ever extracted.',
    },
    {
      icon: VideoOff,
      title: 'No Unnecessary Video Retention',
      desc: 'Live CCTV streams are processed frame-by-frame in memory to produce a single integer passenger count. Raw video frames are discarded immediately.',
    },
    {
      icon: ShieldCheck,
      title: 'No Personal Tracking',
      desc: 'Bounding boxes are counted independently per sampled frame with anonymous labels (P1, P2, …). Passengers are never tracked across buses, routes, or days.',
    },
    {
      icon: Lock,
      title: 'Protected Credentials & Access',
      desc: 'Camera stream credentials are never exposed to the frontend API responses (always masked as ***:***). Passwords use salted cryptographic hashing and JWT-protected role access.',
    },
    {
      icon: Trash2,
      title: 'Data Minimization',
      desc: 'Only aggregate occupancy counts, percentages, crowd status, detection mode (AI/DEMO), confidence, and timestamps are stored in the database.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F7FB] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 sm:px-6 h-16">
          <Link to="/">
            <SeatIQLogo showTagline />
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" /> Back to App
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5" /> Privacy by Design
          </span>
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight">
            SeatIQ Privacy & Security Charter
          </h1>
          <p className="mt-3 text-slate-600 dark:text-slate-400 leading-relaxed">
            SeatIQ exists to tell students whether a college bus has empty seats — not who is
            sitting inside it. Every layer of our CCTV + AI workflow is designed for anonymity and
            minimal data collection.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          {principles.map((p) => (
            <div
              key={p.title}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-card"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300 mb-3">
                <p.icon className="h-5 w-5" />
              </div>
              <h2 className="text-base font-bold">{p.title}</h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {p.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-900 p-6">
          <h2 className="text-base font-bold text-amber-900 dark:text-amber-200">
            Real-World AI Limitations & Transparency
          </h2>
          <p className="mt-2 text-sm text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
            Computer vision counts inside moving buses are estimates affected by occlusion, camera
            mounting angle, lighting conditions, crowded standing aisles, and simultaneous boarding.
            SeatIQ always surfaces detection confidence and explicitly distinguishes{' '}
            <strong>DEMO MODE</strong> simulated data from real <strong>AI MODE</strong> detections.
          </p>
        </div>
      </main>
    </div>
  );
}
