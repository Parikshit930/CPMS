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
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  LogIn,
  Moon,
  Sun,
  Download,
  Smartphone,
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

export default function Landing() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const { dark, toggleDark } = useTheme();
  const { addToast } = useToast();
  const { isNative, isStandalone, ios, canPromptPwa, triggerPwaInstall, apkUrl } = useAppInstall();

  const [openPortal, setOpenPortal] = useState<'student' | 'admin' | null>('student');

  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showStudentPw, setShowStudentPw] = useState(false);
  const [studentLoading, setStudentLoading] = useState(false);

  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPw, setShowAdminPw] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);

  useEffect(() => {
    authApi.warmup();
  }, []);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'student' ? '/student' : '/admin', { replace: true });
    }
  }, [user, navigate]);

  const togglePortalCard = (portal: 'student' | 'admin') => {
    setOpenPortal((prev) => (prev === portal ? null : portal));
  };

  const handlePortalLogin = async (e: React.FormEvent, portal: 'student' | 'admin') => {
    e.preventDefault();
    const email = (portal === 'student' ? studentEmail : adminEmail).trim();
    const password = portal === 'student' ? studentPassword : adminPassword;
    if (!email || !password) {
      addToast('Please enter both email and password.', 'error');
      return;
    }

    if (portal === 'student') setStudentLoading(true);
    else setAdminLoading(true);

    try {
      const { data: res } = await api.post('/auth/login/', { email, password, portal });
      if (portal === 'student' && res.role !== 'student') {
        addToast('This is the Student Portal. Department accounts must sign in through the Department Portal.', 'error');
        return;
      }
      if (portal === 'admin' && res.role === 'student') {
        addToast('This is the Department Portal. Student accounts must sign in through the Student Portal.', 'error');
        return;
      }
      localStorage.setItem('access', res.access);
      localStorage.setItem('refresh', res.refresh);
      setUser(res.user);
      addToast('Login successful', 'success');
      navigate(res.role === 'student' ? '/student' : '/admin', { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Invalid email or password.';
      addToast(String(msg), 'error');
    } finally {
      if (portal === 'student') setStudentLoading(false);
      else setAdminLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between bg-gradient-to-br from-[#EAD4CC]/85 via-[#DFC1B7]/80 to-[#CFA89D]/85 text-[#1F1A1C] dark:from-[#160D10]/95 dark:via-[#1E1116]/95 dark:to-[#120A0D]/95 dark:text-[#F7F2F0] font-body antialiased transition-colors">
      <AmbientBackdrop />

      {/* Top Glass Institutional Header */}
      <header className="pt-[env(safe-area-inset-top)] bg-gradient-to-r from-[#4A2B2F] via-[#5C162E] to-[#751C3A] md:from-[#4A2B2F]/95 md:via-[#5C162E]/95 md:to-[#751C3A]/95 md:backdrop-blur-md text-white border-b border-white/15 shadow-md sticky top-0 z-50">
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
        {/* Asymmetric Dashboard-V63 Style Hero + Portals */}
        <section className="py-8 sm:py-12 lg:py-14">
          <div className="max-w-7xl w-full mx-auto px-4 lg:px-6 flex flex-col gap-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left Burgundy Hero Banner */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: easeSmooth }}
                className="lg:col-span-7 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#5C162E] via-[#751C3A] to-[#8C2345] p-7 sm:p-10 text-white shadow-[0_24px_50px_-14px_rgba(92,22,46,0.45)] flex flex-col justify-between gap-8"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full bg-white/10 blur-2xl"
                />

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-4 max-w-xl">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-[#F2C6D2]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#E5A952]" aria-hidden="true" />
                      <span>Official University Workspace</span>
                    </span>

                    <h1 className="font-heading text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12] text-white">
                      A <span className="font-headline italic font-normal text-[#F2C6D2]">smarter</span> way to resolve campus issues.
                    </h1>

                    <p className="text-sm sm:text-base text-white/80 max-w-md leading-relaxed">
                      Submit grievances, auto-route to the right university department with ML triage, and track live SLA resolution.
                    </p>
                  </div>

                  {/* Animated Circular Progress Gauge */}
                  <div className="shrink-0 flex flex-col items-center justify-center self-start sm:self-center">
                    <div className="relative h-28 w-28 sm:h-32 sm:w-32">
                      <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                        <circle
                          cx="50"
                          cy="50"
                          r="42"
                          fill="none"
                          stroke="rgba(255,255,255,0.16)"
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
                          transition={{ duration: 1.2, delay: 0.2, ease: easeSmooth }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-xl sm:text-2xl font-bold text-white tabular-nums">24/7</span>
                        <span className="text-[10px] font-medium uppercase tracking-wider text-white/75">
                          Live Triage
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Pills */}
                <div className="relative z-10 flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpenPortal('student')}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#1F1A1C] shadow-md hover:bg-[#FBF7F5] active:scale-[0.98] transition-all"
                  >
                    <GraduationCap className="w-4 h-4 text-[#5C162E]" />
                    <span>Student Portal</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOpenPortal('admin')}
                    className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/25 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/25 active:scale-[0.98] transition-all"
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
                        className="inline-flex items-center gap-2 rounded-full bg-[#E5A952] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#1F1A1C] shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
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
                        className="inline-flex items-center gap-2 rounded-full bg-[#E5A952] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#1F1A1C] shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
                      >
                        <Smartphone className="w-4 h-4" />
                        <span>Install App</span>
                      </button>
                    ) : (
                      <a
                        href={apkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full bg-[#E5A952] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#1F1A1C] shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
                      >
                        <Download className="w-4 h-4" />
                        <span>Install App (.apk)</span>
                      </a>
                    )
                  )}
                </div>
              </motion.div>

              {/* Right Frosted Off-White Glass Portal Cards */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                {/* Portal 1: Student Login */}
                <motion.section
                  aria-label="Student Login"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.08, ease: easeSmooth }}
                  className="glass-box overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    aria-expanded={openPortal === 'student'}
                    onClick={() => togglePortalCard('student')}
                    className="w-full text-left p-5 sm:p-6 flex items-center justify-between gap-4 hover:bg-white/50 dark:hover:bg-white/5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5C162E]"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#5C162E] to-[#8C2345] text-white shadow-sm flex items-center justify-center shrink-0">
                        <GraduationCap className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <h2 className="text-lg font-bold text-[#1F1A1C] dark:text-[#F7F2F0]">Student Login</h2>
                        <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                          Google or University Email &amp; Password
                        </p>
                      </div>
                    </div>
                    {openPortal === 'student' ? (
                      <ChevronUp className="w-5 h-5 text-[#5C162E] dark:text-[#F2C6D2] shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#5C162E] dark:text-[#F2C6D2] shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  <AnimatePresence initial={false}>
                    {openPortal === 'student' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25, ease: easeSmooth }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 sm:px-6 pb-6 pt-3 border-t border-[#8C2345]/10 dark:border-white/10 flex flex-col gap-4">
                          <GoogleSignInButton portal="student" />

                          <div className="flex items-center gap-2">
                            <span className="flex-1 h-px bg-[#8C2345]/15 dark:bg-white/15" />
                            <span className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">or sign in with Student Email</span>
                            <span className="flex-1 h-px bg-[#8C2345]/15 dark:bg-white/15" />
                          </div>

                          <form onSubmit={(e) => handlePortalLogin(e, 'student')} className="flex flex-col gap-3.5">
                            <label className="flex flex-col gap-1">
                              <span className="text-xs font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">University / Registered Email</span>
                              <input
                                type="email"
                                required
                                value={studentEmail}
                                onChange={(e) => setStudentEmail(e.target.value)}
                                placeholder="Enter your registered email"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-[#190F13]/85 border border-[#8C2345]/20 dark:border-white/15 text-sm text-[#1F1A1C] dark:text-[#F7F2F0] placeholder:text-[#6E6266] dark:placeholder:text-[#9E8E93] focus:border-[#5C162E] dark:focus:border-[#B8526B] focus:ring-2 focus:ring-[#5C162E]/20 outline-none transition-colors"
                              />
                            </label>

                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between">
                                <label htmlFor="landing-student-pw" className="text-xs font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">
                                  Password
                                </label>
                                <Link to="/forgot-password" className="text-xs font-semibold text-[#8C2345] dark:text-[#F2C6D2] hover:underline">
                                  Forgot password?
                                </Link>
                              </div>
                              <div className="relative flex items-center">
                                <input
                                  id="landing-student-pw"
                                  type={showStudentPw ? 'text' : 'password'}
                                  required
                                  autoComplete="current-password"
                                  value={studentPassword}
                                  onChange={(e) => setStudentPassword(e.target.value)}
                                  placeholder="Enter your password"
                                  className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-white/85 dark:bg-[#190F13]/85 border border-[#8C2345]/20 dark:border-white/15 text-sm text-[#1F1A1C] dark:text-[#F7F2F0] placeholder:text-[#6E6266] dark:placeholder:text-[#9E8E93] focus:border-[#5C162E] dark:focus:border-[#B8526B] focus:ring-2 focus:ring-[#5C162E]/20 outline-none transition-colors"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowStudentPw((v) => !v)}
                                  aria-label="Toggle student password visibility"
                                  className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6E6266] dark:text-[#C4B2B8] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                                >
                                  {showStudentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </div>
                            </div>

                            <button
                              type="submit"
                              disabled={studentLoading}
                              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#5C162E] to-[#8C2345] text-white hover:opacity-95 shadow-md active:scale-[0.99] transition-all text-sm font-semibold disabled:opacity-60"
                            >
                              <LogIn className="w-4 h-4" aria-hidden="true" />
                              <span>{studentLoading ? 'Signing in...' : 'Sign in to Student Portal'}</span>
                            </button>

                            <p className="text-center text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                              New student?{' '}
                              <Link to="/signup" className="text-[#5C162E] dark:text-[#F2C6D2] font-semibold hover:underline">
                                Create Student Account
                              </Link>
                            </p>
                          </form>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.section>

                {/* Portal 2: Department Login */}
                <motion.section
                  aria-label="Department Login"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.14, ease: easeSmooth }}
                  className="glass-box overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    aria-expanded={openPortal === 'admin'}
                    onClick={() => togglePortalCard('admin')}
                    className="w-full text-left p-5 sm:p-6 flex items-center justify-between gap-4 hover:bg-white/50 dark:hover:bg-white/5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#8C2345]"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#8C2345] to-[#B8526B] text-white shadow-sm flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <h2 className="text-lg font-bold text-[#1F1A1C] dark:text-[#F7F2F0]">Department Login</h2>
                        <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                          Google or Staff Email &amp; Password
                        </p>
                      </div>
                    </div>
                    {openPortal === 'admin' ? (
                      <ChevronUp className="w-5 h-5 text-[#8C2345] dark:text-[#F2C6D2] shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#8C2345] dark:text-[#F2C6D2] shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  <AnimatePresence initial={false}>
                    {openPortal === 'admin' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25, ease: easeSmooth }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 sm:px-6 pb-6 pt-3 border-t border-[#8C2345]/10 dark:border-white/10 flex flex-col gap-4">
                          <GoogleSignInButton portal="admin" />

                          <div className="flex items-center gap-2">
                            <span className="flex-1 h-px bg-[#8C2345]/15 dark:bg-white/15" />
                            <span className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">or sign in with Staff Email</span>
                            <span className="flex-1 h-px bg-[#8C2345]/15 dark:bg-white/15" />
                          </div>

                          <form onSubmit={(e) => handlePortalLogin(e, 'admin')} className="flex flex-col gap-3.5">
                            <label className="flex flex-col gap-1">
                              <span className="text-xs font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">Staff Email</span>
                              <input
                                type="email"
                                required
                                value={adminEmail}
                                onChange={(e) => setAdminEmail(e.target.value)}
                                placeholder="Enter your staff email"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-[#190F13]/85 border border-[#8C2345]/20 dark:border-white/15 text-sm text-[#1F1A1C] dark:text-[#F7F2F0] placeholder:text-[#6E6266] dark:placeholder:text-[#9E8E93] focus:border-[#8C2345] dark:focus:border-[#B8526B] focus:ring-2 focus:ring-[#8C2345]/20 outline-none transition-colors"
                              />
                            </label>

                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between">
                                <label htmlFor="landing-admin-pw" className="text-xs font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">
                                  Password
                                </label>
                                <Link to="/forgot-password" className="text-xs font-semibold text-[#8C2345] dark:text-[#F2C6D2] hover:underline">
                                  Forgot password?
                                </Link>
                              </div>
                              <div className="relative flex items-center">
                                <input
                                  id="landing-admin-pw"
                                  type={showAdminPw ? 'text' : 'password'}
                                  required
                                  autoComplete="current-password"
                                  value={adminPassword}
                                  onChange={(e) => setAdminPassword(e.target.value)}
                                  placeholder="Enter your password"
                                  className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-white/85 dark:bg-[#190F13]/85 border border-[#8C2345]/20 dark:border-white/15 text-sm text-[#1F1A1C] dark:text-[#F7F2F0] placeholder:text-[#6E6266] dark:placeholder:text-[#9E8E93] focus:border-[#8C2345] dark:focus:border-[#B8526B] focus:ring-2 focus:ring-[#8C2345]/20 outline-none transition-colors"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowAdminPw((v) => !v)}
                                  aria-label="Toggle department password visibility"
                                  className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6E6266] dark:text-[#C4B2B8] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                                >
                                  {showAdminPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </div>
                            </div>

                            <button
                              type="submit"
                              disabled={adminLoading}
                              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#8C2345] to-[#B8526B] text-white hover:opacity-95 shadow-md active:scale-[0.99] transition-all text-sm font-semibold disabled:opacity-60"
                            >
                              <LogIn className="w-4 h-4" aria-hidden="true" />
                              <span>{adminLoading ? 'Signing in...' : 'Sign in to Department Portal'}</span>
                            </button>

                            <p className="text-center text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                              New department staff?{' '}
                              <Link to="/signup/admin" className="text-[#8C2345] dark:text-[#F2C6D2] font-semibold hover:underline">
                                Register with Staff Code
                              </Link>
                            </p>
                          </form>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.section>
              </div>
            </div>

            {/* 4-Column Dashboard-V63 Style Feature Cards with Sparklines */}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06, duration: 0.3, ease: easeSmooth }}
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

      {/* Institutional Footer */}
      <footer className="bg-[#FBF7F5]/75 md:backdrop-blur-md dark:bg-[#1E1116]/80 border-t border-white/50 dark:border-white/10 py-4">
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
