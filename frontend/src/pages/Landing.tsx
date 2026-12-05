import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AmbientBackdrop } from '../components/ui/motion';
import { easeSmooth } from '../lib/motion';
import {
  FileText,
  Shield,
  BarChart3,
  MessageSquare,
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
import { useAppInstall } from '../lib/appInstall';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { useToast } from '../components/Toast';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { KineticHeadline } from '../components/EntranceIntro';

const features = [
  {
    icon: Brain,
    title: 'ML Auto-Triage',
    desc: 'NLP classification routes submitted complaints to the right department and category.',
    gradient: 'from-[#06B6D4] to-[#3B82F6]',
  },
  {
    icon: FileText,
    title: 'Smart Reporting',
    desc: 'Submit real campus issues with attachments, urgency prediction, and duplicate checks.',
    gradient: 'from-[#10B981] to-[#0D9488]',
  },
  {
    icon: Shield,
    title: 'Role-Based Security',
    desc: 'Strict portal isolation with JWT authentication and scoped department permissions.',
    gradient: 'from-[#8B5CF6] to-[#EC4899]',
  },
  {
    icon: BarChart3,
    title: 'Live Analytics & SLA',
    desc: 'Real-time SLA tracking, resolution ETA forecasting, and CSV exports.',
    gradient: 'from-[#F59E0B] to-[#EF4444]',
  },
  {
    icon: MessageSquare,
    title: 'Feedback Loop',
    desc: 'Post-resolution ratings from students feed back into campus quality tracking.',
    gradient: 'from-[#EC4899] to-[#6366F1]',
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const { dark, toggleDark } = useTheme();
  const { addToast } = useToast();
  const { isNative, isStandalone, ios, canPromptPwa, triggerPwaInstall, apkUrl } = useAppInstall();

  const [openPortal, setOpenPortal] = useState<'student' | 'admin' | null>(null);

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
    <div className="relative min-h-screen flex flex-col justify-between bg-gradient-to-br from-[#FDF4FF]/85 via-[#EFF6FF]/75 to-[#ECFDF5]/85 text-[#1E1B4B] dark:from-[#0D0B1A]/90 dark:via-[#111827]/85 dark:to-[#09151A]/90 dark:text-[#F3E8FF] font-body antialiased transition-colors">
      <AmbientBackdrop />
      {/* Institutional Header */}
      <header className="pt-[env(safe-area-inset-top)] bg-gradient-to-r from-[#4338CA] via-[#6D28D9] to-[#DB2777] md:from-[#4338CA]/95 md:via-[#6D28D9]/95 md:to-[#DB2777]/90 md:backdrop-blur-md dark:from-[#1E1B4B] dark:via-[#4C1D95] dark:to-[#831843] text-white border-b-2 border-[#F59E0B] shadow-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-3.5 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src="/krmu-logo.png"
              alt="K.R. Mangalam University Emblem"
              className="w-10 h-10 rounded-lg object-contain bg-white p-0.5 border border-[#805600] shrink-0"
            />
            <div className="flex flex-col">
              <span className="text-base font-semibold text-white leading-tight">
                K.R. Mangalam University
              </span>
              <span className="text-xs font-semibold text-[#B5C7EA]">
                Problem Management System
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3 sm:gap-5">
            <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-[#B5C7EA]">
              <Link to="/about" className="hover:text-white transition-colors">About</Link>
              <Link to="/help" className="hover:text-white transition-colors">Help</Link>
              <Link to="/contact" className="hover:text-white transition-colors">Contact</Link>
            </nav>

            <button
              type="button"
              onClick={toggleDark}
              aria-label="Toggle color theme"
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 border border-white/25 text-white hover:bg-white/25 transition-colors"
            >
              {dark ? <Sun className="w-4 h-4 text-[#F7BC62]" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1F314D] border border-[#805600]/40">
              <span
                role="status"
                aria-label="Portal online"
                className="inline-block w-2.5 h-2.5 rounded-full bg-[#146C43]"
              />
              <span className="text-xs font-semibold text-white">Campus Portal Online</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Main Two-Portal Login Area */}
        <section className="py-10 sm:py-14 lg:py-16">
          <div className="max-w-5xl w-full mx-auto px-4 lg:px-6 flex flex-col gap-8">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="text-center flex flex-col items-center gap-2.5"
            >
              <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-gradient-to-r from-[#FCE7F3] via-[#EDE9FE] to-[#CFFAFE] text-[#4C1D95] border border-[#8B5CF6]/30 dark:from-[#4C1D95]/50 dark:via-[#831843]/40 dark:to-[#164E63]/50 dark:text-[#F5D0FE] dark:border-[#A78BFA]/30 text-xs font-semibold shadow-sm">
                <ShieldCheck className="w-4 h-4 text-[#EC4899] dark:text-[#F472B6]" aria-hidden="true" />
                <span>Official University Portal</span>
              </span>
              <KineticHeadline
                text="Problem Management System"
                className="font-headline text-3xl sm:text-5xl font-semibold tracking-tight text-balance"
              />
              <p className="text-base text-[#44474D] dark:text-[#C4C6CE] max-w-prose text-pretty">
                Select your portal below to submit, track, or resolve campus and academic issues.
              </p>
              {!isNative && !isStandalone && (
                <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
                  {canPromptPwa ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await triggerPwaInstall();
                        if (ok) addToast('Installing KRMU CPMS App...', 'success');
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#EC4899] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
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
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#EC4899] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Install App</span>
                    </button>
                  ) : (
                    <a
                      href={apkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#EC4899] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
                    >
                      <Download className="w-4 h-4" />
                      <span>Install App (.apk)</span>
                    </a>
                  )}
                </div>
              )}
            </motion.div>

            {/* Exactly Two Portals: Collapsed by default, tap a card to reveal its login form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Portal 1: Student Login */}
              <motion.section
                aria-label="Student Login"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.08, ease: easeSmooth }}
                whileHover={{ y: -3 }}
                className="rounded-2xl sm:rounded-3xl border border-white/85 bg-white/92 md:bg-white/75 md:backdrop-blur-md dark:border-white/[0.14] dark:bg-[#19152B]/92 md:dark:bg-[#19152B]/75 md:hover:border-[#6366F1]/55 md:dark:hover:border-[#A78BFA]/55 overflow-hidden shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_12px_32px_-12px_rgba(79,70,229,0.14)] md:hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,1),0_20px_44px_-12px_rgba(99,102,241,0.22)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_14px_34px_-12px_rgba(0,0,0,0.48)] transition-[transform,box-shadow,border-color] duration-200 flex flex-col"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-[#06B6D4] via-[#6366F1] to-[#EC4899]" />

                <button
                  type="button"
                  aria-expanded={openPortal === 'student'}
                  onClick={() => togglePortalCard('student')}
                  className="w-full text-left p-6 lg:p-7 flex items-center justify-between gap-4 hover:bg-[#F5F3FF]/70 dark:hover:bg-white/5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6366F1]"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#06B6D4] via-[#4F46E5] to-[#7C3AED] text-white shadow-md flex items-center justify-center shrink-0">
                      <GraduationCap className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <h2 className="text-xl font-bold text-[#1B1C1A] dark:text-[#E4E2DF]">Student Login</h2>
                      <p className="text-xs text-[#44474D] dark:text-[#C4C6CE]">
                        Tap to sign in with Google or University Email &amp; Password
                      </p>
                    </div>
                  </div>
                  {openPortal === 'student' ? (
                    <ChevronUp className="w-5 h-5 text-[#0B1F3A] dark:text-[#B5C7EA] shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[#0B1F3A] dark:text-[#B5C7EA] shrink-0" aria-hidden="true" />
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {openPortal === 'student' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.28, ease: easeSmooth }}
                      className="overflow-hidden"
                    >
                      <div className="px-6 lg:px-7 pb-6 lg:pb-7 pt-4 border-t border-[#C4C6CE]/50 dark:border-white/10 flex flex-col gap-4">
                        <GoogleSignInButton portal="student" />

                        <div className="flex items-center gap-2">
                          <span className="flex-1 h-px bg-[#C4C6CE]/60 dark:bg-white/15" />
                          <span className="text-xs text-[#44474D] dark:text-[#C4C6CE]">or sign in with Student Email</span>
                          <span className="flex-1 h-px bg-[#C4C6CE]/60 dark:bg-white/15" />
                        </div>

                        <form onSubmit={(e) => handlePortalLogin(e, 'student')} className="flex flex-col gap-4">
                          <label className="flex flex-col gap-1">
                            <span className="text-xs font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">University / Registered Email</span>
                            <input
                              type="email"
                              required
                              value={studentEmail}
                              onChange={(e) => setStudentEmail(e.target.value)}
                              placeholder="Enter your registered email"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-white/80 dark:bg-[#131412]/75 backdrop-blur-sm border border-[#C4C6CE]/80 dark:border-white/15 text-sm text-[#1B1C1A] dark:text-[#E4E2DF] placeholder:text-[#75777E] dark:placeholder:text-[#8E9098] focus:border-[#0B1F3A] dark:focus:border-[#B5C7EA] focus:ring-2 focus:ring-[#0B1F3A]/20 outline-none transition-colors"
                            />
                          </label>

                          <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between">
                              <label htmlFor="landing-student-pw" className="text-xs font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">
                                Password
                              </label>
                              <Link to="/forgot-password" className="text-xs font-semibold text-[#805600] dark:text-[#F7BC62] hover:underline">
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
                                className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-white/80 dark:bg-[#131412]/75 backdrop-blur-sm border border-[#C4C6CE]/80 dark:border-white/15 text-sm text-[#1B1C1A] dark:text-[#E4E2DF] placeholder:text-[#75777E] dark:placeholder:text-[#8E9098] focus:border-[#0B1F3A] dark:focus:border-[#B5C7EA] focus:ring-2 focus:ring-[#0B1F3A]/20 outline-none transition-colors"
                              />
                              <button
                                type="button"
                                onClick={() => setShowStudentPw((v) => !v)}
                                aria-label="Toggle student password visibility"
                                className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-[#44474D] dark:text-[#C4C6CE] hover:bg-[#EFEEEB] dark:hover:bg-[#2A2A28] transition-colors"
                              >
                                {showStudentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={studentLoading}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#EC4899] text-white hover:opacity-95 shadow-md hover:shadow-lg active:scale-[0.99] transition-all text-sm font-semibold disabled:opacity-60"
                          >
                            <LogIn className="w-4 h-4" aria-hidden="true" />
                            <span>{studentLoading ? 'Signing in...' : 'Sign in to Student Portal'}</span>
                          </button>

                          <p className="text-center text-xs text-[#44474D] dark:text-[#C4C6CE]">
                            New student?{' '}
                            <Link to="/signup" className="text-[#0B1F3A] dark:text-[#B5C7EA] font-semibold hover:underline">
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
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.16, ease: easeSmooth }}
                whileHover={{ y: -3 }}
                className="rounded-2xl sm:rounded-3xl border border-white/85 bg-white/92 md:bg-white/75 md:backdrop-blur-md dark:border-white/[0.14] dark:bg-[#19152B]/92 md:dark:bg-[#19152B]/75 md:hover:border-[#EC4899]/55 md:dark:hover:border-[#F472B6]/55 overflow-hidden shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_12px_32px_-12px_rgba(236,72,153,0.12)] md:hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,1),0_20px_44px_-12px_rgba(245,158,11,0.20)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_14px_34px_-12px_rgba(0,0,0,0.48)] transition-[transform,box-shadow,border-color] duration-200 flex flex-col"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-[#F59E0B] via-[#EC4899] to-[#8B5CF6]" />

                <button
                  type="button"
                  aria-expanded={openPortal === 'admin'}
                  onClick={() => togglePortalCard('admin')}
                  className="w-full text-left p-6 lg:p-7 flex items-center justify-between gap-4 hover:bg-[#FDF2F8]/70 dark:hover:bg-white/5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#EC4899]"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#F59E0B] via-[#F97316] to-[#EC4899] text-white shadow-md flex items-center justify-center shrink-0">
                      <Building2 className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <h2 className="text-xl font-bold text-[#1B1C1A] dark:text-[#E4E2DF]">Department Login</h2>
                      <p className="text-xs text-[#44474D] dark:text-[#C4C6CE]">
                        Tap to sign in with Google or Staff Email &amp; Password
                      </p>
                    </div>
                  </div>
                  {openPortal === 'admin' ? (
                    <ChevronUp className="w-5 h-5 text-[#805600] dark:text-[#F7BC62] shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[#805600] dark:text-[#F7BC62] shrink-0" aria-hidden="true" />
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {openPortal === 'admin' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.28, ease: easeSmooth }}
                      className="overflow-hidden"
                    >
                      <div className="px-6 lg:px-7 pb-6 lg:pb-7 pt-4 border-t border-[#C4C6CE]/50 dark:border-white/10 flex flex-col gap-4">
                        <GoogleSignInButton portal="admin" />

                        <div className="flex items-center gap-2">
                          <span className="flex-1 h-px bg-[#C4C6CE]/60 dark:bg-white/15" />
                          <span className="text-xs text-[#44474D] dark:text-[#C4C6CE]">or sign in with Staff Email</span>
                          <span className="flex-1 h-px bg-[#C4C6CE]/60 dark:bg-white/15" />
                        </div>

                        <form onSubmit={(e) => handlePortalLogin(e, 'admin')} className="flex flex-col gap-4">
                          <label className="flex flex-col gap-1">
                            <span className="text-xs font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">Staff Email</span>
                            <input
                              type="email"
                              required
                              value={adminEmail}
                              onChange={(e) => setAdminEmail(e.target.value)}
                              placeholder="Enter your staff email"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-white/80 dark:bg-[#131412]/75 backdrop-blur-sm border border-[#C4C6CE]/80 dark:border-white/15 text-sm text-[#1B1C1A] dark:text-[#E4E2DF] placeholder:text-[#75777E] dark:placeholder:text-[#8E9098] focus:border-[#805600] dark:focus:border-[#F7BC62] focus:ring-2 focus:ring-[#805600]/20 outline-none transition-colors"
                            />
                          </label>

                          <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between">
                              <label htmlFor="landing-admin-pw" className="text-xs font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">
                                Password
                              </label>
                              <Link to="/forgot-password" className="text-xs font-semibold text-[#805600] dark:text-[#F7BC62] hover:underline">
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
                                className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-white/80 dark:bg-[#131412]/75 backdrop-blur-sm border border-[#C4C6CE]/80 dark:border-white/15 text-sm text-[#1B1C1A] dark:text-[#E4E2DF] placeholder:text-[#75777E] dark:placeholder:text-[#8E9098] focus:border-[#805600] dark:focus:border-[#F7BC62] focus:ring-2 focus:ring-[#805600]/20 outline-none transition-colors"
                              />
                              <button
                                type="button"
                                onClick={() => setShowAdminPw((v) => !v)}
                                aria-label="Toggle department password visibility"
                                className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-[#44474D] dark:text-[#C4C6CE] hover:bg-[#EFEEEB] dark:hover:bg-[#2A2A28] transition-colors"
                              >
                                {showAdminPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={adminLoading}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-gradient-to-r from-[#F59E0B] via-[#F97316] to-[#EC4899] text-white hover:opacity-95 shadow-md hover:shadow-lg active:scale-[0.99] transition-all text-sm font-semibold disabled:opacity-60"
                          >
                            <LogIn className="w-4 h-4" aria-hidden="true" />
                            <span>{adminLoading ? 'Signing in...' : 'Sign in to Department Portal'}</span>
                          </button>

                          <p className="text-center text-xs text-[#44474D] dark:text-[#C4C6CE]">
                            New department staff?{' '}
                            <Link to="/signup/admin" className="text-[#805600] dark:text-[#F7BC62] font-semibold hover:underline">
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
        </section>

        <section className="border-t border-[#C4C6CE]/50 dark:border-white/10 bg-[#F5F3F0]/55 backdrop-blur-sm dark:bg-[#131412]/55 px-4 py-14">
          <div className="mx-auto max-w-6xl">
            <motion.h2
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, ease: easeSmooth }}
              className="font-headline text-2xl sm:text-3xl font-semibold text-center text-[#1B1C1A] dark:text-[#E4E2DF]"
            >
              Why use our system?
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: 0.05, ease: easeSmooth }}
              className="mx-auto mt-2 max-w-2xl text-center text-[#44474D] dark:text-[#C4C6CE]"
            >
              A single intelligent platform for students and department staff to manage campus issues.
            </motion.p>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
              {features.map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05, duration: 0.28, ease: easeSmooth }}
                  className="glass-box-hover p-5"
                >
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${f.gradient} text-white flex items-center justify-center shadow-md`}>
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">{f.title}</h3>
                  <p className="mt-2 text-xs text-[#44474D] dark:text-[#C4C6CE]">{f.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Institutional Footer */}
      <footer className="bg-white/70 backdrop-blur-md dark:bg-[#1B1C1A]/70 border-t border-[#C4C6CE]/50 dark:border-white/10 py-4">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <span className="text-xs text-[#44474D] dark:text-[#C4C6CE]">
            K.R. Mangalam University · Sohna Road, Gurugram
          </span>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#44474D] dark:text-[#C4C6CE]">
            <span>Need help? Contact your department office or IT helpdesk.</span>
            <Link to="/privacy" className="hover:text-[#0B1F3A] dark:hover:text-[#B5C7EA] font-medium">Privacy</Link>
            <Link to="/terms" className="hover:text-[#0B1F3A] dark:hover:text-[#B5C7EA] font-medium">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
