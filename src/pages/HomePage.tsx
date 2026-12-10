import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Building2,
  MapPin,
  MessageSquare,
  PhoneCall,
  Shield,
  Siren,
  Users,
} from 'lucide-react';
import { LanguageSelector } from '../components/LanguageSelector';
import { OfflineBanner } from '../components/OfflineBanner';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useAuth } from '../context/AuthContext';

export const HomePage: React.FC = () => {
  const { t, user, health } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <OfflineBanner />

      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6 lg:px-8 py-2">
          <Link to="/" className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-[#0B1F3A] text-white shrink-0">
              <Shield className="h-4 w-4 sm:h-5 sm:w-5 text-teal-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="block text-sm sm:text-base font-bold leading-tight tracking-tight text-[#0B1F3A] font-display">
                {t.brandName}
              </span>
              <span className="block text-[11px] font-medium leading-tight text-slate-600">
                {t.institutionName}
              </span>
            </div>
          </Link>

          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#about" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <a href="#features" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#preparedness" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              Preparedness
            </a>
            <Link to="/login" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              Login
            </Link>
            <Link to="/register" className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0">
              Register
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center">
              <LanguageSelector compact />
            </div>
            <PWAInstallButton />
            <Link
              to={user ? '/app' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#132F54] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{user ? 'Open Dashboard' : 'Login'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Hero */}
      <main className="flex-1">
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-stretch lg:gap-12 lg:px-8 lg:py-16">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-semibold tracking-wide text-teal-800">
                {t.brandSubtitle}
              </p>
              <h1 className="mt-3 text-balance font-display text-[clamp(2.15rem,4vw,3.4rem)] font-bold leading-[1.12] tracking-tight text-[#0B1F3A]">
                {t.heroHeadline}
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                {t.heroSupporting}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap"
                >
                  <span>{t.exploreCta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1F3A] hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <span>{t.loginCta}</span>
                </Link>
              </div>

              <div className="mt-8 border-t border-slate-200 pt-5 text-xs text-slate-600">
                <div className="flex items-center gap-2 font-medium text-slate-800">
                  <PhoneCall className="h-4 w-4 text-red-700 shrink-0" aria-hidden="true" />
                  <span>
                    Immediate emergency? Call{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {health?.emergencyHelplines.primary || '112'}
                    </span>{' '}
                    (Emergency) ·{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {health?.emergencyHelplines.disaster || '1078'}
                    </span>{' '}
                    (Disaster Helpline)
                  </span>
                </div>
                <p className="mt-1.5 text-slate-500">
                  Developed at {t.institutionName}. {t.disclaimerBanner}
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-64 sm:h-80 lg:h-full min-h-[300px] overflow-hidden rounded-xl border border-slate-200 bg-[#0B1F3A]">
                <img
                  src="/src/assets/images/hero_emergency_ops_1796907520997.jpg"
                  alt="Civic emergency operations and preparedness coordination center"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#061326]/70 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <p className="text-xs font-medium text-teal-300">
                    Coordinated Public Safety · 4 Role Portals
                  </p>
                  <p className="mt-0.5 text-sm font-semibold">
                    Citizens · Emergency Responders · Government Officials · System Administrators
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About & Role Workflow */}
        <section id="about" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-teal-800">About DisasterGuard</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Unified preparedness and incident coordination
              </h2>
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600">
                Built as a scalable civic engineering project at {t.institutionName}, DisasterGuard
                connects residents, field response units, disaster management officials, and system
                administrators with strict role-based access control and verified information workflows.
              </p>
            </div>

            <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-mono text-slate-500 tabular-nums">01</p>
                <h3 className="mt-1 text-base font-semibold text-[#0B1F3A]">Verified Alerts & Map</h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Clear separation between verified official alerts, community reports awaiting review,
                  and simulated training alerts.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-mono text-slate-500 tabular-nums">02</p>
                <h3 className="mt-1 text-base font-semibold text-[#0B1F3A]">Tracked SOS Workflow</h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Citizens receive a unique incident reference and follow real-time responder assignment,
                  arrival, and resolution milestones.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-mono text-slate-500 tabular-nums">03</p>
                <h3 className="mt-1 text-base font-semibold text-[#0B1F3A]">Least-Privilege Security</h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Role selection never grants authority; the backend verifies assigned roles and enforces
                  Row Level Security on every record.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-mono text-slate-500 tabular-nums">04</p>
                <h3 className="mt-1 text-base font-semibold text-[#0B1F3A]">Offline-Ready PWA</h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Preparedness guides, household checklists, and emergency contacts remain accessible even
                  when cellular connectivity drops.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Key Features */}
        <section id="features" className="border-y border-slate-200 bg-white py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-teal-800">Core Platform Capabilities</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Built for clarity during high-stress events
              </h2>
            </div>

            <div className="mt-8 grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 flex flex-col">
                <div className="h-56 overflow-hidden bg-slate-200">
                  <img
                    src="/src/assets/images/community_shelter_hall_1796907523344.jpg"
                    alt="Municipal community emergency shelter and relief station"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-6">
                  <div className="flex items-center gap-2 text-xs font-medium text-teal-800">
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                    <span>Shelter Discovery · OpenStreetMap & Leaflet</span>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-[#0B1F3A]">
                    Shelters, Hospitals & Verified Relief Resources
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">
                    Locate emergency shelters, trauma hospitals, food/water points, and accessibility
                    support with source attribution and last-updated timestamps.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 grid gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-red-700">
                    <Siren className="h-4 w-4" aria-hidden="true" />
                    <span>SOS Emergency Assistance</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-[#0B1F3A]">
                    Structured Dispatch & Status Timeline
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Submit GPS or manual locations, people count, medical needs, and track responder
                    progress from submission to resolution.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-800">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    <span>Disaster Alerts & Community Reports</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-[#0B1F3A]">
                    Verified Official Bulletins
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Government officials publish, update, and expire alerts while moderating citizen
                    hazard reports before public map display.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-teal-800">
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    <span>AI Disaster Assistant · EN / KN / HI</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-[#0B1F3A]">
                    Multilingual Safety Guidance
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Powered securely on the server by Gemini to explain preparedness steps and alert
                    instructions in English, Kannada, and Hindi.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Preparedness Showcase */}
        <section id="preparedness" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
              <img
                src="/src/assets/images/preparedness_kit_flatlay_1796907521856.jpg"
                alt="Household emergency preparedness kit including medical pouch, radio, flashlight, water, and document sleeve"
                referrerPolicy="no-referrer"
                className="h-64 w-full object-cover sm:h-72"
              />
            </div>
            <div className="lg:col-span-7">
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Preparedness Resource Center</span>
              </div>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Actionable guides for before, during, and after every hazard
              </h2>
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600">
                Access reviewed guidance for floods, earthquakes, cyclones, landslides, heatwaves,
                wildfires, severe storms, and tsunamis—along with interactive household kit checklists
                and family "I Am Safe" check-ins.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  Interactive Shelter & Hazard Map
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  Consent-Based Family Check-Ins
                </span>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#132F54]"
                >
                  Register as Citizen
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Open Demo Presentation
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-[#0B1F3A] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-lg">
              <div className="text-base font-bold text-white font-display">
                {t.brandName} · {t.institutionName}
              </div>
              <p className="mt-1 text-xs text-slate-400">{t.brandSubtitle}</p>
              <p className="mt-3 text-xs leading-relaxed text-slate-300">{t.disclaimerBanner}</p>
            </div>
            <div className="flex flex-wrap gap-6 text-xs font-medium">
              <a href="#about" className="hover:text-white">About</a>
              <a href="#features" className="hover:text-white">Features</a>
              <a href="#preparedness" className="hover:text-white">Preparedness</a>
              <Link to="/login" className="hover:text-white">Login</Link>
              <Link to="/register" className="hover:text-white">Citizen Register</Link>
            </div>
          </div>
          <div className="mt-8 border-t border-slate-800 pt-5 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>© {new Date().getFullYear()} DisasterGuard · K S Institute of Technology</span>
            <span className="font-mono tabular-nums">Emergency: 112 · Disaster: 1078 · Ambulance: 108</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
