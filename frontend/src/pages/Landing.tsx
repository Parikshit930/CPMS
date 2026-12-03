import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FileText,
  Shield,
  BarChart3,
  MessageSquare,
  GraduationCap,
  Building2,
  Brain,
  Sparkles,
  Clock,
  Target,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  LogIn,
  Moon,
  Sun,
} from 'lucide-react';
import api, { mlApi } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { useToast } from '../components/Toast';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';

const features = [
  { icon: Brain, title: 'ML Auto-Triage', desc: 'Scikit-Learn NLP classifies department & category with explainable keywords.' },
  { icon: FileText, title: 'Smart Reporting', desc: 'Submit complaints with attachments, urgency prediction, and duplicate checks.' },
  { icon: Shield, title: 'Role-Based Security', desc: 'Strict portal isolation with JWT authentication & scoped permissions.' },
  { icon: BarChart3, title: 'Live Analytics & SLA', desc: 'Regression ETA forecasting, hotspot clustering, and CSV exports.' },
  { icon: MessageSquare, title: 'Feedback Loop', desc: 'Post-resolution ratings feed back into campus quality tracking.' },
];

type PublicMlSummary = {
  category_model: string;
  category_accuracy: number;
  category_macro_f1: number;
  department_accuracy: number;
  priority_model: string;
  priority_accuracy: number;
  regressor_model: string;
  regressor_mae_hours: number;
  dataset: { total_samples: number; num_categories: number; num_departments: number };
};

type DemoPrediction = {
  predicted_category_name: string;
  predicted_department_name: string;
  category_confidence: number;
  predicted_priority: string;
  priority_confidence: number;
  estimated_resolution_hours: number;
  escalation_risk: number;
  sentiment_label: string;
  xai_keywords: { term: string; reason: string }[];
};

const DEMO_EXAMPLES = [
  {
    label: 'WiFi Outage',
    title: 'Hostel WiFi down before online quiz',
    description: 'Eduroam wireless router on 3rd floor has zero internet connectivity since morning.',
  },
  {
    label: 'Electrical Hazard',
    title: 'Sparking switchboard in Room 214',
    description: 'Bare live wire near classroom staircase landing sparking dangerously.',
  },
  {
    label: 'Fee Refund',
    title: 'Double tuition fee deducted via UPI',
    description: 'Accounts portal timed out and charged semester fee twice; receipt unpaid.',
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const { dark, toggleDark } = useTheme();
  const { addToast } = useToast();

  const [openPortal, setOpenPortal] = useState<'student' | 'admin' | null>(null);

  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showStudentPw, setShowStudentPw] = useState(false);
  const [studentLoading, setStudentLoading] = useState(false);

  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPw, setShowAdminPw] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);

  const [summary, setSummary] = useState<PublicMlSummary | null>(null);
  const [demoTitle, setDemoTitle] = useState(DEMO_EXAMPLES[0].title);
  const [demoDesc, setDemoDesc] = useState(DEMO_EXAMPLES[0].description);
  const [demoPred, setDemoPred] = useState<DemoPrediction | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'student' ? '/student' : '/admin', { replace: true });
    }
  }, [user, navigate]);

  const runDemo = (title = demoTitle, description = demoDesc) => {
    if (title.trim().length + description.trim().length < 8) return;
    setDemoLoading(true);
    mlApi
      .predict({ title, description })
      .then(({ data }) => setDemoPred(data))
      .catch(() => {})
      .finally(() => setDemoLoading(false));
  };

  useEffect(() => {
    mlApi.publicSummary().then(({ data }) => setSummary(data)).catch(() => {});
    mlApi
      .predict({ title: DEMO_EXAMPLES[0].title, description: DEMO_EXAMPLES[0].description })
      .then(({ data }) => setDemoPred(data))
      .catch(() => {});
  }, []);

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
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-b from-[#F5F3F0] via-[#FBF9F6] to-[#F5F3F0] text-[#1B1C1A] dark:from-[#131412] dark:via-[#1B1C1A] dark:to-[#131412] dark:text-[#E4E2DF] font-body antialiased transition-colors">
      {/* Institutional Header */}
      <header className="bg-[#0B1F3A] dark:bg-[#0E0E0D] text-white border-b-2 border-[#805600] shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-3.5 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src="/krmu-emblem.svg"
              alt="K.R. Mangalam University Emblem"
              className="w-10 h-10 rounded object-cover bg-white p-0.5 border border-[#805600] shrink-0"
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
              <a href="#ml-demo" className="hover:text-white transition-colors">AI Demo</a>
              <Link to="/about" className="hover:text-white transition-colors">About</Link>
              <Link to="/help" className="hover:text-white transition-colors">Help</Link>
              <Link to="/contact" className="hover:text-white transition-colors">Contact</Link>
            </nav>

            <button
              type="button"
              onClick={toggleDark}
              aria-label="Toggle color theme"
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#1F314D] border border-[#805600]/40 text-[#B5C7EA] hover:text-white transition-colors"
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
        {/* Main Two-Portal Login Area (Stitch Design) */}
        <section className="py-10 sm:py-14 lg:py-16">
          <div className="max-w-5xl w-full mx-auto px-4 lg:px-6 flex flex-col gap-8">
            {/* Centered Page Heading */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="text-center flex flex-col items-center gap-2.5"
            >
              <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-[#FFEEDB] text-[#442C00] border border-[#805600]/30 dark:bg-[#875A00]/30 dark:text-[#FFDBA9] dark:border-[#F7BC62]/30 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Official University Portal</span>
              </span>
              <h1 className="font-headline text-3xl sm:text-5xl font-semibold tracking-tight text-[#1B1C1A] dark:text-[#E4E2DF] text-balance">
                Problem Management System
              </h1>
              <p className="text-base text-[#44474D] dark:text-[#C4C6CE] max-w-prose text-pretty">
                Select your portal below to submit, track, or resolve campus and academic issues.
              </p>
            </motion.div>

            {/* Exactly Two Portals: Collapsed by default, tap a card to reveal its login form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Portal 1: Student Login */}
              <section
                aria-label="Student Login"
                className="bg-white dark:bg-[#1F201E] border border-[#C4C6CE] dark:border-[#44474D] hover:border-[#0B1F3A] dark:hover:border-[#B5C7EA] rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-200 flex flex-col"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-[#0B1F3A] to-[#1F314D] dark:from-[#B5C7EA] dark:to-[#4D5F7D]" />

                <button
                  type="button"
                  aria-expanded={openPortal === 'student'}
                  onClick={() => togglePortalCard('student')}
                  className="w-full text-left p-6 lg:p-7 flex items-center justify-between gap-4 hover:bg-[#F5F3F0]/60 dark:hover:bg-[#2A2A28]/60 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0B1F3A]"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#B5C7EA] dark:text-[#0B1F3A] shadow-sm flex items-center justify-center shrink-0">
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

                {openPortal === 'student' && (
                  <div className="px-6 lg:px-7 pb-6 lg:pb-7 pt-4 border-t border-[#C4C6CE] dark:border-[#44474D] flex flex-col gap-4">
                    <GoogleSignInButton portal="student" />

                    <div className="flex items-center gap-2">
                      <span className="flex-1 h-px bg-[#C4C6CE] dark:bg-[#44474D]" />
                      <span className="text-xs text-[#44474D] dark:text-[#C4C6CE]">or sign in with Student Email</span>
                      <span className="flex-1 h-px bg-[#C4C6CE] dark:bg-[#44474D]" />
                    </div>

                    <form onSubmit={(e) => handlePortalLogin(e, 'student')} className="flex flex-col gap-4">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">University / Registered Email</span>
                        <input
                          type="email"
                          required
                          value={studentEmail}
                          onChange={(e) => setStudentEmail(e.target.value)}
                          placeholder="student@krmu.edu"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#131412] border border-[#C4C6CE] dark:border-[#44474D] text-sm text-[#1B1C1A] dark:text-[#E4E2DF] placeholder:text-[#75777E] dark:placeholder:text-[#8E9098] focus:border-[#0B1F3A] dark:focus:border-[#B5C7EA] focus:ring-2 focus:ring-[#0B1F3A]/20 outline-none transition-colors"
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
                            className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-white dark:bg-[#131412] border border-[#C4C6CE] dark:border-[#44474D] text-sm text-[#1B1C1A] dark:text-[#E4E2DF] placeholder:text-[#75777E] dark:placeholder:text-[#8E9098] focus:border-[#0B1F3A] dark:focus:border-[#B5C7EA] focus:ring-2 focus:ring-[#0B1F3A]/20 outline-none transition-colors"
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
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0B1F3A] text-white hover:bg-[#1F314D] dark:bg-[#B5C7EA] dark:text-[#0B1F3A] dark:hover:bg-[#cddbf2] shadow-sm hover:shadow-md active:scale-[0.99] transition-all text-sm font-semibold disabled:opacity-60"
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
                )}
              </section>

              {/* Portal 2: Department Login */}
              <section
                aria-label="Department Login"
                className="bg-white dark:bg-[#1F201E] border border-[#C4C6CE] dark:border-[#44474D] hover:border-[#805600] dark:hover:border-[#F7BC62] rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-200 flex flex-col"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-[#805600] to-[#0B1F3A] dark:from-[#F7BC62] dark:to-[#B5C7EA]" />

                <button
                  type="button"
                  aria-expanded={openPortal === 'admin'}
                  onClick={() => togglePortalCard('admin')}
                  className="w-full text-left p-6 lg:p-7 flex items-center justify-between gap-4 hover:bg-[#F5F3F0]/60 dark:hover:bg-[#2A2A28]/60 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#805600]"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-[#FFEEDB] text-[#442C00] border border-[#805600]/30 dark:bg-[#875A00]/40 dark:text-[#FFDBA9] dark:border-[#F7BC62]/30 shadow-sm flex items-center justify-center shrink-0">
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

                {openPortal === 'admin' && (
                  <div className="px-6 lg:px-7 pb-6 lg:pb-7 pt-4 border-t border-[#C4C6CE] dark:border-[#44474D] flex flex-col gap-4">
                    <GoogleSignInButton portal="admin" />

                    <div className="flex items-center gap-2">
                      <span className="flex-1 h-px bg-[#C4C6CE] dark:bg-[#44474D]" />
                      <span className="text-xs text-[#44474D] dark:text-[#C4C6CE]">or sign in with Staff Email</span>
                      <span className="flex-1 h-px bg-[#C4C6CE] dark:bg-[#44474D]" />
                    </div>

                    <form onSubmit={(e) => handlePortalLogin(e, 'admin')} className="flex flex-col gap-4">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">Staff Email</span>
                        <input
                          type="email"
                          required
                          value={adminEmail}
                          onChange={(e) => setAdminEmail(e.target.value)}
                          placeholder="staff@krmu.edu"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#131412] border border-[#C4C6CE] dark:border-[#44474D] text-sm text-[#1B1C1A] dark:text-[#E4E2DF] placeholder:text-[#75777E] dark:placeholder:text-[#8E9098] focus:border-[#805600] dark:focus:border-[#F7BC62] focus:ring-2 focus:ring-[#805600]/20 outline-none transition-colors"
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
                            className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-white dark:bg-[#131412] border border-[#C4C6CE] dark:border-[#44474D] text-sm text-[#1B1C1A] dark:text-[#E4E2DF] placeholder:text-[#75777E] dark:placeholder:text-[#8E9098] focus:border-[#805600] dark:focus:border-[#F7BC62] focus:ring-2 focus:ring-[#805600]/20 outline-none transition-colors"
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
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0B1F3A] text-white hover:bg-[#1F314D] dark:bg-[#F7BC62] dark:text-[#442C00] dark:hover:bg-[#f9ca80] shadow-sm hover:shadow-md active:scale-[0.99] transition-all text-sm font-semibold disabled:opacity-60"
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
                )}
              </section>
            </div>
          </div>
        </section>

        {/* Live ML Capstone Showcase Section */}
        <section id="ml-demo" className="border-t border-[#C4C6CE] dark:border-[#44474D] bg-white dark:bg-[#1B1C1A] px-4 py-14">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="text-center max-w-3xl mx-auto">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFEEDB] dark:bg-[#875A00]/30 px-3 py-1 text-xs font-semibold text-[#442C00] dark:text-[#FFDBA9] border border-[#805600]/30 dark:border-[#F7BC62]/30">
                <Sparkles className="h-3.5 w-3.5" /> Live Scikit-Learn ML Pipeline
              </span>
              <h2 className="mt-3 font-headline text-2xl sm:text-3xl font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">
                Interactive AI Complaint Triage Demo
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#44474D] dark:text-[#C4C6CE]">
                Test our trained NLP classifiers, urgency predictor, SLA regressor, and explainable AI keywords right here.
              </p>
            </div>

            {summary && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-[#C4C6CE] dark:border-[#44474D] p-4 bg-[#F5F3F0] dark:bg-[#1F201E]">
                  <p className="text-xs text-[#44474D] dark:text-[#C4C6CE] flex items-center gap-1"><Target className="h-3.5 w-3.5 text-[#0B1F3A] dark:text-[#B5C7EA]" /> Dept Routing Accuracy</p>
                  <p className="text-2xl font-bold text-[#0B1F3A] dark:text-[#B5C7EA] mt-1">{(summary.department_accuracy * 100).toFixed(1)}%</p>
                  <p className="text-xs text-[#44474D] dark:text-[#C4C6CE] mt-0.5">{summary.dataset.num_departments} departments</p>
                </div>
                <div className="rounded-xl border border-[#C4C6CE] dark:border-[#44474D] p-4 bg-[#F5F3F0] dark:bg-[#1F201E]">
                  <p className="text-xs text-[#44474D] dark:text-[#C4C6CE] flex items-center gap-1"><Brain className="h-3.5 w-3.5 text-[#805600] dark:text-[#F7BC62]" /> Category Classifier</p>
                  <p className="text-2xl font-bold text-[#805600] dark:text-[#F7BC62] mt-1">{(summary.category_accuracy * 100).toFixed(1)}%</p>
                  <p className="text-xs text-[#44474D] dark:text-[#C4C6CE] mt-0.5">{summary.category_model} ({summary.dataset.num_categories} classes)</p>
                </div>
                <div className="rounded-xl border border-[#C4C6CE] dark:border-[#44474D] p-4 bg-[#F5F3F0] dark:bg-[#1F201E]">
                  <p className="text-xs text-[#44474D] dark:text-[#C4C6CE] flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-[#0B1F3A] dark:text-[#B5C7EA]" /> Resolution ETA MAE</p>
                  <p className="text-2xl font-bold text-[#0B1F3A] dark:text-[#B5C7EA] mt-1">±{summary.regressor_mae_hours} hrs</p>
                  <p className="text-xs text-[#44474D] dark:text-[#C4C6CE] mt-0.5">{summary.regressor_model}</p>
                </div>
                <div className="rounded-xl border border-[#C4C6CE] dark:border-[#44474D] p-4 bg-[#F5F3F0] dark:bg-[#1F201E]">
                  <p className="text-xs text-[#44474D] dark:text-[#C4C6CE]">Training Corpus</p>
                  <p className="text-2xl font-bold text-[#1B1C1A] dark:text-[#E4E2DF] mt-1">{summary.dataset.total_samples}</p>
                  <p className="text-xs text-[#44474D] dark:text-[#C4C6CE] mt-0.5">Curated + live DB grievances</p>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-[#C4C6CE] dark:border-[#44474D] bg-[#F5F3F0] dark:bg-[#1F201E] p-5 sm:p-8 shadow-sm grid gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {DEMO_EXAMPLES.map((ex) => (
                    <Button
                      key={ex.label}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setDemoTitle(ex.title);
                        setDemoDesc(ex.description);
                        runDemo(ex.title, ex.description);
                      }}
                    >
                      {ex.label}
                    </Button>
                  ))}
                </div>
                <Input
                  value={demoTitle}
                  onChange={(e) => setDemoTitle(e.target.value)}
                  placeholder="Enter a sample complaint title..."
                />
                <Textarea
                  value={demoDesc}
                  onChange={(e) => setDemoDesc(e.target.value)}
                  rows={3}
                  placeholder="Describe the campus issue..."
                />
                <Button onClick={() => runDemo()} disabled={demoLoading} className="gap-2">
                  <Brain className="h-4 w-4" />
                  {demoLoading ? 'Predicting...' : 'Predict Department, Priority & ETA'}
                </Button>
              </div>

              {demoPred && (
                <div className="rounded-xl border border-[#C4C6CE] dark:border-[#44474D] bg-white dark:bg-[#131412] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C4C6CE] dark:border-[#44474D] pb-3">
                    <div>
                      <p className="text-xs text-[#44474D] dark:text-[#C4C6CE]">Predicted Routing</p>
                      <p className="font-semibold text-lg text-[#0B1F3A] dark:text-[#B5C7EA]">
                        {demoPred.predicted_category_name} · {demoPred.predicted_department_name}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#D1F2E1] dark:bg-[#146C43]/30 px-3 py-1 text-xs font-semibold text-[#0A3622] dark:text-[#D1F2E1]">
                      {Math.round(demoPred.category_confidence * 100)}% match
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="rounded-lg bg-[#F5F3F0] dark:bg-[#1F201E] p-3">
                      <p className="text-[#44474D] dark:text-[#C4C6CE]">Priority</p>
                      <p className="font-bold uppercase text-[#805600] dark:text-[#F7BC62] mt-1">{demoPred.predicted_priority}</p>
                    </div>
                    <div className="rounded-lg bg-[#F5F3F0] dark:bg-[#1F201E] p-3">
                      <p className="text-[#44474D] dark:text-[#C4C6CE]">Est. Resolution</p>
                      <p className="font-bold mt-1 text-[#1B1C1A] dark:text-[#E4E2DF]">~{demoPred.estimated_resolution_hours}h</p>
                    </div>
                    <div className="rounded-lg bg-[#F5F3F0] dark:bg-[#1F201E] p-3">
                      <p className="text-[#44474D] dark:text-[#C4C6CE]">Escalation Risk</p>
                      <p className={`font-bold mt-1 ${demoPred.escalation_risk >= 0.6 ? 'text-[#BA1A1A] dark:text-[#FFB4AB]' : 'text-[#146C43] dark:text-[#D1F2E1]'}`}>
                        {Math.round(demoPred.escalation_risk * 100)}%
                      </p>
                    </div>
                  </div>
                  {demoPred.xai_keywords?.length > 0 && (
                    <div>
                      <p className="text-xs text-[#44474D] dark:text-[#C4C6CE] mb-1.5">Explainable AI Keywords</p>
                      <div className="flex flex-wrap gap-1.5">
                        {demoPred.xai_keywords.map((k, idx) => (
                          <span key={idx} className="rounded-full bg-[#FFEEDB] dark:bg-[#875A00]/40 px-2.5 py-0.5 text-xs text-[#442C00] dark:text-[#FFDBA9] font-mono">
                            {k.term}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="border-t border-[#C4C6CE] dark:border-[#44474D] bg-[#F5F3F0] dark:bg-[#131412] px-4 py-14">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-headline text-2xl sm:text-3xl font-semibold text-center text-[#1B1C1A] dark:text-[#E4E2DF]">Why use our system?</h2>
            <p className="mx-auto mt-2 max-w-2xl text-center text-[#44474D] dark:text-[#C4C6CE]">
              A single intelligent platform for students and department staff to manage campus issues.
            </p>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
              {features.map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06 }}
                  className="rounded-xl border border-[#C4C6CE] dark:border-[#44474D] bg-white dark:bg-[#1F201E] p-5 shadow-sm hover:shadow-md hover:border-[#0B1F3A] dark:hover:border-[#B5C7EA] transition-all"
                >
                  <div className="w-11 h-11 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#B5C7EA] dark:text-[#0B1F3A] flex items-center justify-center">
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
      <footer className="bg-white dark:bg-[#1B1C1A] border-t border-[#C4C6CE] dark:border-[#44474D] py-4">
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
