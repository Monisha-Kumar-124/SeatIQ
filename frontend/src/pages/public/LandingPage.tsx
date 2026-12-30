import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Armchair,
  Cctv,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  Bus,
  CheckCircle2,
  EyeOff,
} from 'lucide-react';
import { SeatIQLogo } from '../../components/SeatIQLogo';
import { publicService } from '../../services/api';

export function LandingPage() {
  const [stats, setStats] = useState({
    total_buses: 12,
    total_routes: 5,
    mode: 'DEMO',
    green_max_pct: 70,
    yellow_max_pct: 100,
  });

  useEffect(() => {
    publicService
      .stats()
      .then((s) => setStats(s))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 h-16">
          <SeatIQLogo showTagline />
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#problem" className="hover:text-teal-700">The Problem</a>
            <a href="#how-it-works" className="hover:text-teal-700">How It Works</a>
            <a href="#states" className="hover:text-teal-700">Crowd Levels</a>
            <Link to="/privacy" className="hover:text-teal-700">Privacy</Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-sky-50/70 via-white to-white pt-14 pb-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-800">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Campus Bus Occupancy Platform
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1]">
              Know before you board.{' '}
              <span className="text-teal-600">Standing is optional.</span>
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
              Students crowd into the first arriving college bus simply because they don&apos;t know
              the bus right behind has empty seats. SeatIQ turns existing bus CCTV cameras into
              real-time, privacy-safe seat availability indicators.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-soft hover:bg-teal-700 transition-colors"
              >
                Open Live Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Student Sign Up
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-3 text-sm text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {stats.total_buses} Tracked Buses
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {stats.total_routes} Campus Routes
              </span>
              <span className="flex items-center gap-1.5">
                <EyeOff className="h-4 w-4 text-teal-600" /> Zero Face Recognition
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl border border-slate-200 bg-white p-3 shadow-2xl">
              <img
                src="/assets/home-screen.png"
                alt="SeatIQ mobile interface showing Bus 101A seats available, 102B standing space, 103C fully crowded, and 104D seats available"
                className="w-full rounded-2xl object-cover"
              />
              <div className="absolute -bottom-4 left-6 right-6 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Instant Green · Yellow · Red Status
                </span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                  {stats.mode} READY
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Impact Section */}
      <section id="problem" className="py-20 bg-slate-50 border-y border-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid lg:grid-cols-2 gap-12 items-center">
          <div className="rounded-3xl overflow-hidden border border-slate-200 shadow-soft bg-white">
            <img
              src="/assets/student-experience.png"
              alt="College students checking SeatIQ before boarding buses"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-5">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-600">
              The Commute Problem
            </p>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              It isn&apos;t a bus shortage. It&apos;s an information gap.
            </h2>
            <p className="text-slate-600 leading-relaxed">
              On busy college corridors, six buses often run back-to-back. Yet 90% of daily student
              commuters panic-board the first bus, standing packed for 30–40 minutes while the bus
              just minutes behind leaves with empty seats.
            </p>
            <ul className="space-y-3 text-sm text-slate-700">
              {[
                'No new buses or timetable changes required.',
                'Reuses existing campus bus CCTV safety cameras.',
                'Spreads students evenly across consecutive buses.',
                'Calmer boarding, safer aisles, and less morning fatigue.',
              ].map((pt) => (
                <li key={pt} className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-600">
              How SeatIQ Works
            </p>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900">
              Existing CCTV + Privacy-Safe Computer Vision
            </h2>
            <p className="mt-3 text-slate-600">
              Frames are analyzed strictly for anonymous human counts, smoothed over a rolling
              window, converted into occupancy status, and pushed to students in seconds.
            </p>
          </div>
          <div className="rounded-3xl overflow-hidden border border-slate-200 shadow-soft mb-10">
            <img
              src="/assets/how-it-works.png"
              alt="How SeatIQ works: overhead bus CCTV feeds into AI passenger counter and student mobile app"
              className="w-full object-cover"
            />
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: Cctv,
                title: '1. Existing CCTV Feed',
                desc: 'Connects to permitted onboard cameras or sample MP4 feeds via OpenCV — credentials stay encrypted/masked on the server.',
              },
              {
                icon: ShieldCheck,
                title: '2. Anonymous YOLOv8 Counting',
                desc: 'Counts generic human silhouettes only. No facial recognition, no biometrics, no personal tracking, and no unnecessary video storage.',
              },
              {
                icon: Bus,
                title: '3. Smart Bus Recommendations',
                desc: 'Ranks upcoming buses on each route by available seats and arrival time so students pick the calmest ride.',
              },
            ].map((step) => (
              <div
                key={step.title}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white mb-4">
                  <step.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Three Crowd Levels */}
      <section id="states" className="py-20 bg-slate-50 border-t border-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-3xl font-extrabold text-slate-900">Three Simple Crowd Signals</h2>
            <p className="mt-2 text-slate-600">
              Configurable thresholds calculated against each bus&apos;s real seating capacity.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white mb-4">
                <Armchair className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-emerald-900">GREEN – Seats Available</h3>
              <p className="mt-1 text-xs font-semibold text-emerald-700">
                Up to {stats.green_max_pct}% seating capacity
              </p>
              <p className="mt-3 text-sm text-emerald-900/80">
                Comfortable boarding with estimated open seats clearly displayed.
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-white mb-4">
                <UserRound className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-amber-900">YELLOW – Standing Space Only</h3>
              <p className="mt-1 text-xs font-semibold text-amber-800">
                {stats.green_max_pct}% – {stats.yellow_max_pct}% capacity
              </p>
              <p className="mt-3 text-sm text-amber-900/80">
                Seats are nearly or completely occupied; standing space remains.
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-600 text-white mb-4">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-rose-900">RED – Fully Crowded</h3>
              <p className="mt-1 text-xs font-semibold text-rose-700">
                Above {stats.yellow_max_pct}% capacity
              </p>
              <p className="mt-3 text-sm text-rose-900/80">
                Standing passengers exceed seated capacity. SeatIQ suggests waiting for the next
                green bus.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-300 py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <SeatIQLogo lightText showTagline />
          <div className="flex items-center gap-6 text-xs">
            <Link to="/privacy" className="hover:text-white">Privacy & Security</Link>
            <Link to="/login" className="hover:text-white">Student & Admin Login</Link>
            <Link to="/register" className="hover:text-white">Register</Link>
          </div>
          <p className="text-xs text-slate-500">
            © 2026 SeatIQ. Privacy-first smart campus transit.
          </p>
        </div>
      </footer>
    </div>
  );
}
