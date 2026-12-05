import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Shield,
  BarChart3,
  GraduationCap,
  Building2,
  Brain,
  ShieldCheck,
  Eye,
  EyeOff,
  LogIn,
  Moon,
  Sun,
  Download,
  Smartphone,
  X,
} from 'lucide-react';
import api, { authApi } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { useToast } from '../components/Toast';
import { useAppInstall } from '../lib/appInstall';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { AmbientBackdrop } from '../components/ui/motion';
import { easeSmooth } from '../lib/motion';

const features = [
  {
    icon: Brain,
    title: 'ML Auto-Triage',
    desc: 'NLP routing sends issues straight to the right department.',
    accent: '#5C162E',
    spark: 'M2 18 L14 14 L26 16 L38 9 L50 11 L62 4',
  },
  {
    icon: FileText,
    title: 'Smart Reporting',
    desc: 'Submit real campus issues with attachments and urgency scoring.',
    accent: '#6C8AE4',
    spark: 'M2 16 L14 17 L26 11 L38 13 L50 7 L62 5',
  },
  {
    icon: Shield,
    title: 'Role Isolation',
    desc: 'Strict JWT authentication and scoped department access.',
    accent: '#5BA88F',
    spark: 'M2 15 L14 12 L26 14 L38 8 L50 9 L62 4',
  },
  {
    icon: BarChart3,
    title: 'Live SLA & Analytics',
    desc: 'Real-time SLA tracking, ETA forecasting, and CSV exports.',
    accent: '#E5A952',
    spark: 'M2 19 L14 15 L26 12 L38 13 L50 6 L62 3',
  },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Landing() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const { dark, toggleDark } = useTheme();
  const { addToast } = useToast();
  const { isNative, isStandalone, ios, canPromptPwa, triggerPwaInstall, apkUrl } = useAppInstall();

  const [activeModal, setActiveModal] = useState<'student' | 'admin' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    authApi.warmup();
  }, []);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'student' ? '/student' : '/admin', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  const openPortalModal = (portal: 'student' | 'admin') => {
    setEmail('');
    setPassword('');
    setShowPw(false);
    setActiveModal(portal);
  };

  const handlePortalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModal) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      addToast('Please enter both email and password.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const { data: res } = await api.post('/auth/login/', {
        email: trimmedEmail,
        password,
        portal: activeModal,
      });
      if (activeModal === 'student' && res.role !== 'student') {
        addToast('This is the Student Portal. Department accounts must sign in through the Department Portal.', 'error');
        return;
      }
      if (activeModal === 'admin' && res.role === 'student') {
        addToast('This is the Department Portal. Student accounts must sign in through the Student Portal.', 'error');
        return;
      }
      localStorage.setItem('access', res.access);
      localStorage.setItem('refresh', res.refresh);
      setUser(res.user);
      addToast(`Welcome back, ${res.user?.full_name || 'User'}!`, 'success');
      navigate(res.role === 'student' ? '/student' : '/admin', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Invalid email or password.';
      addToast(String(msg), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between bg-gradient-to-br from-[#EAD4CC]/85 via-[#DFC1B7]/80 to-[#CFA89D]/85 text-[#1F1A1C] dark:from-[#160D10]/95 dark:via-[#1E1116]/95 dark:to-[#120A0D]/95 dark:text-[#F7F2F0] font-body antialiased transition-colors">
      <AmbientBackdrop />

      {/* Top Glass Institutional Header */}
      <header className="pt-[env(safe-area-inset-top)] bg-[#4A2B2F]/85 md:backdrop-blur-md text-white border-b border-white/15 shadow-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-3.5 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src="/krmu-logo.png"
              alt="K.R. Mangalam University Emblem"
              className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 border border-white/30 shrink-0 shadow-sm"
            />
            <div className="flex flex-col">
              <span className="text-base font-semibold text-white leading-tight">
                K.R. Mangalam University
              </span>
              <span className="text-xs font-medium text-[#F2C6D2]">
                CPMS · Problem Management System
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3 sm:gap-5">
            <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-white/80">
              <Link to="/about" className="hover:text-white transition-colors">About</Link>
              <Link to="/help" className="hover:text-white transition-colors">Help</Link>
              <Link to="/contact" className="hover:text-white transition-colors">Contact</Link>
            </nav>

            <button
              type="button"
              onClick={toggleDark}
              aria-label="Toggle color theme"
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 border border-white/20 text-white hover:bg-white/25 transition-colors"
            >
              {dark ? <Sun className="w-4 h-4 text-[#E5A952]" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/20">
              <span
                role="status"
                aria-label="Portal online"
                className="inline-block w-2 h-2 rounded-full bg-[#10B981]"
              />
              <span className="text-xs font-semibold text-white">Portal Online</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="py-10 sm:py-14 lg:py-16">
          <div className="max-w-6xl w-full mx-auto px-4 lg:px-6 flex flex-col gap-8">
            {/* Full-Width Frosted Burgundy Hero Banner with 2 Portal Trigger Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: easeSmooth }}
              className="relative overflow-hidden rounded-3xl border border-white/25 bg-gradient-to-br from-[#5C162E]/90 via-[#751C3A]/88 to-[#8C2345]/90 backdrop-blur-md p-7 sm:p-11 text-white shadow-[0_24px_56px_-14px_rgba(92,22,46,0.45)] flex flex-col justify-between gap-8 transform-gpu"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(242,198,210,0.22) 0%, rgba(229,169,82,0.12) 45%, transparent 72%)',
                }}
              />

              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
                <div className="space-y-4 max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-[#F2C6D2]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#E5A952]" aria-hidden="true" />
                    <span>{getGreeting()} · KRMU Campus Portal</span>
                  </span>

                  <h1 className="font-heading text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12] text-white">
                    A <span className="font-headline italic font-normal text-[#F2C6D2]">smarter</span> way to resolve campus issues.
                  </h1>

                  <p className="text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
                    Submit grievances, auto-route to the right university department with ML triage, and track live SLA resolution.
                  </p>
                </div>

                {/* Animated Circular Progress Gauge */}
                <div className="shrink-0 flex flex-col items-center justify-center self-start md:self-center">
                  <div className="relative h-28 w-28 sm:h-32 sm:w-32">
                    <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="rgba(255,255,255,0.18)"
                        strokeWidth="8"
                      />
                      <motion.circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="#F2C6D2"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray="264"
                        initial={{ strokeDashoffset: 264 }}
                        animate={{ strokeDashoffset: 42 }}
                        transition={{ duration: 1.1, delay: 0.15, ease: easeSmooth }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-xl sm:text-2xl font-bold text-white tabular-nums">24/7</span>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-white/80">
                        Live Triage
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Student Portal, Department Portal, Install App */}
              <div className="relative z-10 flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openPortalModal('student')}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#1F1A1C] shadow-lg hover:bg-[#FBF7F5] active:scale-[0.97] transition-all transform-gpu"
                >
                  <GraduationCap className="w-4 h-4 text-[#5C162E]" />
                  <span>Student Portal</span>
                </button>

                <button
                  type="button"
                  onClick={() => openPortalModal('admin')}
                  className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:bg-white/25 active:scale-[0.97] transition-all transform-gpu"
                >
                  <Building2 className="w-4 h-4 text-[#F2C6D2]" />
                  <span>Department Portal</span>
                </button>

                {!isNative && !isStandalone && (
                  canPromptPwa ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await triggerPwaInstall();
                        if (ok) addToast('Installing CPMS App...', 'success');
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-[#E5A952] px-5 py-3 text-sm font-semibold text-[#1F1A1C] shadow-md hover:opacity-95 active:scale-[0.97] transition-all transform-gpu"
                    >
                      <Download className="w-4 h-4" />
                      <span>Install App</span>
                    </button>
                  ) : ios ? (
                    <button
                      type="button"
                      onClick={() =>
                        addToast('In Safari, tap the Share button and choose "Add to Home Screen".', 'info')
                      }
                      className="inline-flex items-center gap-2 rounded-full bg-[#E5A952] px-5 py-3 text-sm font-semibold text-[#1F1A1C] shadow-md hover:opacity-95 active:scale-[0.97] transition-all transform-gpu"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Install App</span>
                    </button>
                  ) : (
                    <a
                      href={apkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-[#E5A952] px-5 py-3 text-sm font-semibold text-[#1F1A1C] shadow-md hover:opacity-95 active:scale-[0.97] transition-all transform-gpu"
                    >
                      <Download className="w-4 h-4" />
                      <span>Install App (.apk)</span>
                    </a>
                  )
                )}
              </div>
            </motion.div>

            {/* 4-Column Frosted Glass Feature Cards */}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05, duration: 0.28, ease: easeSmooth }}
                  className="glass-box-hover p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div
                        className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shadow-sm"
                        style={{ backgroundColor: f.accent }}
                      >
                        <f.icon className="h-5 w-5" />
                      </div>
                      <svg className="h-6 w-16 opacity-80" viewBox="0 0 64 22" fill="none">
                        <path
                          d={f.spark}
                          stroke={f.accent}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                    <h3 className="mt-4 font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">{f.title}</h3>
                    <p className="mt-1.5 text-xs text-[#6E6266] dark:text-[#C4B2B8] leading-relaxed">{f.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Glass Login Popup Modal */}
      <AnimatePresence>
        {activeModal && (
          <motion.div
            key="portal-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setActiveModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#EFE4E0]/80 dark:bg-[#0D0407]/85 backdrop-blur-3xl p-4"
          >
            {/* Animated Burgundy & Champagne Ambient Theme Orbs */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
              <motion.div
                animate={{ scale: [1, 1.16, 1], x: [0, 28, 0], y: [0, -20, 0] }}
                transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#8C2345]/35 dark:bg-[#8C2345]/50 blur-3xl transform-gpu"
              />
              <motion.div
                animate={{ scale: [1, 1.2, 1], x: [0, -26, 0], y: [0, 22, 0] }}
                transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-[#DFC1B7]/65 dark:bg-[#DFC1B7]/25 blur-3xl transform-gpu"
              />
            </div>

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={activeModal === 'student' ? 'Student Portal Login' : 'Department Portal Login'}
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-box relative z-10 w-full max-w-md overflow-hidden border-white/60 dark:border-white/20 shadow-[0_24px_80px_rgba(92,22,46,0.28)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.6)] transform-gpu"
            >
              <div
                className={
                  activeModal === 'student'
                    ? 'h-1.5 bg-gradient-to-r from-[#5C162E] via-[#8C2345] to-[#B8526B]'
                    : 'h-1.5 bg-gradient-to-r from-[#4A2B2F] via-[#8C2345] to-[#E5A952]'
                }
              />

              <div className="p-6 sm:p-7 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={
                        activeModal === 'student'
                          ? 'w-11 h-11 rounded-2xl bg-gradient-to-br from-[#5C162E] to-[#8C2345] text-white flex items-center justify-center shadow-md'
                          : 'w-11 h-11 rounded-2xl bg-gradient-to-br from-[#8C2345] to-[#B8526B] text-white flex items-center justify-center shadow-md'
                      }
                    >
                      {activeModal === 'student' ? (
                        <GraduationCap className="w-5 h-5" />
                      ) : (
                        <Building2 className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <h2 className="font-heading text-xl font-bold text-[#1F1A1C] dark:text-[#F7F2F0]">
                        {activeModal === 'student' ? 'Student Portal' : 'Department Portal'}
                      </h2>
                      <p className="text-xs text-[#4A3B40] dark:text-[#E5D3CE]">
                        {activeModal === 'student'
                          ? 'Sign in or register with Google or Email'
                          : 'Sign in with authorized Staff Google or Email'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    aria-label="Close login modal"
                    className="rounded-full p-1.5 text-[#4A3B40] hover:bg-black/10 dark:text-[#E5D3CE] dark:hover:bg-white/10 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <GoogleSignInButton portal={activeModal} hideDivider />

                <div className="flex items-center gap-2">
                  <span className="flex-1 h-px bg-[#5C162E]/20 dark:bg-white/20" />
                  <span className="text-xs font-medium text-[#4A3B40] dark:text-[#DFC1B7]">
                    or continue with email
                  </span>
                  <span className="flex-1 h-px bg-[#5C162E]/20 dark:bg-white/20" />
                </div>

                <form onSubmit={handlePortalLogin} className="space-y-4">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">
                      {activeModal === 'student' ? 'University / Registered Email' : 'Staff Email'}
                    </span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        activeModal === 'student'
                          ? 'Enter your registered email'
                          : 'Enter your staff email'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/50 dark:bg-white/10 backdrop-blur-sm border border-white/60 dark:border-white/20 text-sm text-[#1F1A1C] dark:text-[#F7F2F0] placeholder:text-[#6E6266] dark:placeholder:text-[#C4B2B8] focus:bg-white/75 dark:focus:bg-white/15 focus:border-[#5C162E] focus:ring-2 focus:ring-[#5C162E]/20 outline-none transition-colors"
                    />
                  </label>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label htmlFor="modal-pw" className="text-xs font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">
                        Password
                      </label>
                      <Link
                        to="/forgot-password"
                        onClick={() => setActiveModal(null)}
                        className="text-xs font-semibold text-[#8C2345] dark:text-[#F2C6D2] hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative flex items-center">
                      <input
                        id="modal-pw"
                        type={showPw ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-white/50 dark:bg-white/10 backdrop-blur-sm border border-white/60 dark:border-white/20 text-sm text-[#1F1A1C] dark:text-[#F7F2F0] placeholder:text-[#6E6266] dark:placeholder:text-[#C4B2B8] focus:bg-white/75 dark:focus:bg-white/15 focus:border-[#5C162E] focus:ring-2 focus:ring-[#5C162E]/20 outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6E6266] dark:text-[#C4B2B8] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                      >
                        {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#5C162E] to-[#8C2345] text-white hover:opacity-95 shadow-md active:scale-[0.98] transition-all text-sm font-semibold disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {submitting
                        ? 'Signing in...'
                        : activeModal === 'student'
                        ? 'Sign in to Student Portal'
                        : 'Sign in to Department Portal'}
                    </span>
                  </button>

                  <p className="text-center text-xs text-[#4A3B40] dark:text-[#E5D3CE]">
                    {activeModal === 'student' ? (
                      <>
                        New student?{' '}
                        <Link
                          to="/signup"
                          onClick={() => setActiveModal(null)}
                          className="text-[#5C162E] dark:text-[#F2C6D2] font-semibold hover:underline"
                        >
                          Create Student Account
                        </Link>
                      </>
                    ) : (
                      <>
                        New department staff?{' '}
                        <Link
                          to="/signup/admin"
                          onClick={() => setActiveModal(null)}
                          className="text-[#8C2345] dark:text-[#F2C6D2] font-semibold hover:underline"
                        >
                          Register with Staff Code
                        </Link>
                      </>
                    )}
                  </p>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Institutional Footer */}
      <footer className="bg-white/35 md:backdrop-blur-md dark:bg-[#1E1116]/45 border-t border-white/40 dark:border-white/10 py-4">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <span className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
            K.R. Mangalam University · Sohna Road, Gurugram
          </span>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#6E6266] dark:text-[#C4B2B8]">
            <span>Need help? Contact your department office or IT helpdesk.</span>
            <Link to="/privacy" className="hover:text-[#5C162E] dark:hover:text-[#F2C6D2] font-medium">Privacy</Link>
            <Link to="/terms" className="hover:text-[#5C162E] dark:hover:text-[#F2C6D2] font-medium">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
