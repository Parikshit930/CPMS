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
} from 'lucide-react';
import api, { mlApi } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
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
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-b from-krmu-surface-low via-krmu-surface to-krmu-surface-low text-krmu-ink font-body antialiased">
      {/* Institutional Header */}
      <header className="bg-krmu-navy text-white border-b-2 border-krmu-gold shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-3.5 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src="/krmu-emblem.svg"
              alt="K.R. Mangalam University Emblem"
              className="w-10 h-10 rounded object-cover bg-white p-0.5 border border-krmu-gold shrink-0"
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

          <div className="flex items-center gap-4 sm:gap-6">
            <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-[#B5C7EA]">
              <a href="#ml-demo" className="hover:text-white transition-colors">AI Demo</a>
              <Link to="/about" className="hover:text-white transition-colors">About</Link>
              <Link to="/help" className="hover:text-white transition-colors">Help</Link>
              <Link to="/contact" className="hover:text-white transition-colors">Contact</Link>
            </nav>

            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-krmu-navy-light border border-krmu-gold/40">
              <span
                role="status"
                aria-label="Portal online"
                className="inline-block w-2.5 h-2.5 rounded-full bg-success"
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
              <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-krmu-gold-soft text-krmu-gold-dark border border-krmu-gold/30 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Official University Portal</span>
              </span>
              <h1 className="font-headline text-3xl sm:text-5xl font-semibold tracking-tight text-krmu-ink text-balance">
                Problem Management System
              </h1>
              <p className="text-base text-krmu-muted max-w-prose text-pretty">
                Select your portal below to submit, track, or resolve campus and academic issues.
              </p>
            </motion.div>

            {/* Exactly Two Portals: Collapsed by default, tap a card to reveal its login form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Portal 1: Student Login */}
              <section
                aria-label="Student Login"
                className="bg-white border border-krmu-outline-variant hover:border-krmu-navy rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-200 flex flex-col"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-krmu-navy to-krmu-navy-light" />

                <button
                  type="button"
                  aria-expanded={openPortal === 'student'}
                  onClick={() => togglePortalCard('student')}
                  className="w-full text-left p-6 lg:p-7 flex items-center justify-between gap-4 hover:bg-krmu-surface-low/60 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-krmu-navy"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-krmu-navy text-white shadow-sm flex items-center justify-center shrink-0">
                      <GraduationCap className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <h2 className="text-xl font-bold text-krmu-ink">Student Login</h2>
                      <p className="text-xs text-krmu-muted">
                        Tap to sign in with Google or University Email &amp; Password
                      </p>
                    </div>
                  </div>
                  {openPortal === 'student' ? (
                    <ChevronUp className="w-5 h-5 text-krmu-navy shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-krmu-navy shrink-0" aria-hidden="true" />
                  )}
                </button>

                {openPortal === 'student' && (
                  <div className="px-6 lg:px-7 pb-6 lg:pb-7 pt-4 border-t border-krmu-outline-variant flex flex-col gap-4">
                    <GoogleSignInButton portal="student" />

                    <div className="flex items-center gap-2">
                      <span className="flex-1 h-px bg-krmu-outline-variant" />
                      <span className="text-xs text-krmu-muted">or sign in with Student Email</span>
                      <span className="flex-1 h-px bg-krmu-outline-variant" />
                    </div>

                    <form onSubmit={(e) => handlePortalLogin(e, 'student')} className="flex flex-col gap-4">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-krmu-ink">University / Registered Email</span>
                        <input
                          type="email"
                          required
                          value={studentEmail}
                          onChange={(e) => setStudentEmail(e.target.value)}
                          placeholder="student@krmu.edu"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-krmu-outline-variant text-sm text-krmu-ink placeholder:text-krmu-outline focus:border-krmu-navy focus:ring-2 focus:ring-krmu-navy/20 outline-none transition-colors"
                        />
                      </label>

                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <label htmlFor="landing-student-pw" className="text-xs font-semibold text-krmu-ink">
                            Password
                          </label>
                          <Link to="/forgot-password" className="text-xs font-semibold text-krmu-gold hover:underline">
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
                            className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-white border border-krmu-outline-variant text-sm text-krmu-ink placeholder:text-krmu-outline focus:border-krmu-navy focus:ring-2 focus:ring-krmu-navy/20 outline-none transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowStudentPw((v) => !v)}
                            aria-label="Toggle student password visibility"
                            className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-krmu-muted hover:bg-krmu-surface-mid transition-colors"
                          >
                            {showStudentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={studentLoading}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-krmu-navy text-white hover:bg-krmu-navy-light shadow-sm hover:shadow-md active:scale-[0.99] transition-all text-sm font-semibold disabled:opacity-60"
                      >
                        <LogIn className="w-4 h-4" aria-hidden="true" />
                        <span>{studentLoading ? 'Signing in...' : 'Sign in to Student Portal'}</span>
                      </button>

                      <p className="text-center text-xs text-krmu-muted">
                        New student?{' '}
                        <Link to="/signup" className="text-krmu-navy font-semibold hover:underline">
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
                className="bg-white border border-krmu-outline-variant hover:border-krmu-gold rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-200 flex flex-col"
              >
                <div className="h-1.5 w-full bg-gradient-to-r from-krmu-gold to-krmu-navy" />

                <button
                  type="button"
                  aria-expanded={openPortal === 'admin'}
                  onClick={() => togglePortalCard('admin')}
                  className="w-full text-left p-6 lg:p-7 flex items-center justify-between gap-4 hover:bg-krmu-surface-low/60 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-krmu-gold"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-krmu-gold-soft text-krmu-gold-dark border border-krmu-gold/30 shadow-sm flex items-center justify-center shrink-0">
                      <Building2 className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <h2 className="text-xl font-bold text-krmu-ink">Department Login</h2>
                      <p className="text-xs text-krmu-muted">
                        Tap to sign in with Google or Staff Email &amp; Password
                      </p>
                    </div>
                  </div>
                  {openPortal === 'admin' ? (
                    <ChevronUp className="w-5 h-5 text-krmu-gold shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-krmu-gold shrink-0" aria-hidden="true" />
                  )}
                </button>

                {openPortal === 'admin' && (
                  <div className="px-6 lg:px-7 pb-6 lg:pb-7 pt-4 border-t border-krmu-outline-variant flex flex-col gap-4">
                    <GoogleSignInButton portal="admin" />

                    <div className="flex items-center gap-2">
                      <span className="flex-1 h-px bg-krmu-outline-variant" />
                      <span className="text-xs text-krmu-muted">or sign in with Staff Email</span>
                      <span className="flex-1 h-px bg-krmu-outline-variant" />
                    </div>

                    <form onSubmit={(e) => handlePortalLogin(e, 'admin')} className="flex flex-col gap-4">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-krmu-ink">Staff Email</span>
                        <input
                          type="email"
                          required
                          value={adminEmail}
                          onChange={(e) => setAdminEmail(e.target.value)}
                          placeholder="staff@krmu.edu"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-krmu-outline-variant text-sm text-krmu-ink placeholder:text-krmu-outline focus:border-krmu-gold focus:ring-2 focus:ring-krmu-gold/20 outline-none transition-colors"
                        />
                      </label>

                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <label htmlFor="landing-admin-pw" className="text-xs font-semibold text-krmu-ink">
                            Password
                          </label>
                          <Link to="/forgot-password" className="text-xs font-semibold text-krmu-gold hover:underline">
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
                            className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-white border border-krmu-outline-variant text-sm text-krmu-ink placeholder:text-krmu-outline focus:border-krmu-gold focus:ring-2 focus:ring-krmu-gold/20 outline-none transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminPw((v) => !v)}
                            aria-label="Toggle department password visibility"
                            className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-krmu-muted hover:bg-krmu-surface-mid transition-colors"
                          >
                            {showAdminPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={adminLoading}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-krmu-navy text-white hover:bg-krmu-navy-light shadow-sm hover:shadow-md active:scale-[0.99] transition-all text-sm font-semibold disabled:opacity-60"
                      >
                        <LogIn className="w-4 h-4" aria-hidden="true" />
                        <span>{adminLoading ? 'Signing in...' : 'Sign in to Department Portal'}</span>
                      </button>

                      <p className="text-center text-xs text-krmu-muted">
                        New department staff?{' '}
                        <Link to="/signup/admin" className="text-krmu-gold font-semibold hover:underline">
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
        <section id="ml-demo" className="border-t border-krmu-outline-variant bg-white px-4 py-14">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="text-center max-w-3xl mx-auto">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-krmu-gold-soft px-3 py-1 text-xs font-semibold text-krmu-gold-dark border border-krmu-gold/30">
                <Sparkles className="h-3.5 w-3.5" /> Live Scikit-Learn ML Pipeline
              </span>
              <h2 className="mt-3 font-headline text-2xl sm:text-3xl font-semibold text-krmu-ink">
                Interactive AI Complaint Triage Demo
              </h2>
              <p className="mt-2 text-sm sm:text-base text-krmu-muted">
                Test our trained NLP classifiers, urgency predictor, SLA regressor, and explainable AI keywords right here.
              </p>
            </div>

            {summary && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-krmu-outline-variant p-4 bg-krmu-surface-low">
                  <p className="text-xs text-krmu-muted flex items-center gap-1"><Target className="h-3.5 w-3.5 text-krmu-navy" /> Dept Routing Accuracy</p>
                  <p className="text-2xl font-bold text-krmu-navy mt-1">{(summary.department_accuracy * 100).toFixed(1)}%</p>
                  <p className="text-xs text-krmu-muted mt-0.5">{summary.dataset.num_departments} departments</p>
                </div>
                <div className="rounded-xl border border-krmu-outline-variant p-4 bg-krmu-surface-low">
                  <p className="text-xs text-krmu-muted flex items-center gap-1"><Brain className="h-3.5 w-3.5 text-krmu-gold" /> Category Classifier</p>
                  <p className="text-2xl font-bold text-krmu-gold mt-1">{(summary.category_accuracy * 100).toFixed(1)}%</p>
                  <p className="text-xs text-krmu-muted mt-0.5">{summary.category_model} ({summary.dataset.num_categories} classes)</p>
                </div>
                <div className="rounded-xl border border-krmu-outline-variant p-4 bg-krmu-surface-low">
                  <p className="text-xs text-krmu-muted flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-krmu-navy" /> Resolution ETA MAE</p>
                  <p className="text-2xl font-bold text-krmu-navy mt-1">±{summary.regressor_mae_hours} hrs</p>
                  <p className="text-xs text-krmu-muted mt-0.5">{summary.regressor_model}</p>
                </div>
                <div className="rounded-xl border border-krmu-outline-variant p-4 bg-krmu-surface-low">
                  <p className="text-xs text-krmu-muted">Training Corpus</p>
                  <p className="text-2xl font-bold text-krmu-ink mt-1">{summary.dataset.total_samples}</p>
                  <p className="text-xs text-krmu-muted mt-0.5">Curated + live DB grievances</p>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-krmu-outline-variant bg-krmu-surface-low p-5 sm:p-8 shadow-sm grid gap-6 lg:grid-cols-2">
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
                <Button onClick={() => runDemo()} disabled={demoLoading} className="gap-2 bg-krmu-navy hover:bg-krmu-navy-light text-white">
                  <Brain className="h-4 w-4" />
                  {demoLoading ? 'Predicting...' : 'Predict Department, Priority & ETA'}
                </Button>
              </div>

              {demoPred && (
                <div className="rounded-xl border border-krmu-outline-variant bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-krmu-outline-variant pb-3">
                    <div>
                      <p className="text-xs text-krmu-muted">Predicted Routing</p>
                      <p className="font-semibold text-lg text-krmu-navy">
                        {demoPred.predicted_category_name} · {demoPred.predicted_department_name}
                      </p>
                    </div>
                    <span className="rounded-full bg-success-container px-3 py-1 text-xs font-semibold text-on-success-container">
                      {Math.round(demoPred.category_confidence * 100)}% match
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="rounded-lg bg-krmu-surface-low p-3">
                      <p className="text-krmu-muted">Priority</p>
                      <p className="font-bold uppercase text-krmu-gold mt-1">{demoPred.predicted_priority}</p>
                    </div>
                    <div className="rounded-lg bg-krmu-surface-low p-3">
                      <p className="text-krmu-muted">Est. Resolution</p>
                      <p className="font-bold mt-1 text-krmu-ink">~{demoPred.estimated_resolution_hours}h</p>
                    </div>
                    <div className="rounded-lg bg-krmu-surface-low p-3">
                      <p className="text-krmu-muted">Escalation Risk</p>
                      <p className={`font-bold mt-1 ${demoPred.escalation_risk >= 0.6 ? 'text-destructive' : 'text-success'}`}>
                        {Math.round(demoPred.escalation_risk * 100)}%
                      </p>
                    </div>
                  </div>
                  {demoPred.xai_keywords?.length > 0 && (
                    <div>
                      <p className="text-xs text-krmu-muted mb-1.5">Explainable AI Keywords</p>
                      <div className="flex flex-wrap gap-1.5">
                        {demoPred.xai_keywords.map((k, idx) => (
                          <span key={idx} className="rounded-full bg-krmu-gold-soft px-2.5 py-0.5 text-xs text-krmu-gold-dark font-mono">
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

        <section className="border-t border-krmu-outline-variant bg-krmu-surface-low px-4 py-14">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-headline text-2xl sm:text-3xl font-semibold text-center text-krmu-ink">Why use our system?</h2>
            <p className="mx-auto mt-2 max-w-2xl text-center text-krmu-muted">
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
                  className="rounded-xl border border-krmu-outline-variant bg-white p-5 shadow-sm hover:shadow-md hover:border-krmu-navy transition-all"
                >
                  <div className="w-11 h-11 rounded-lg bg-krmu-navy text-white flex items-center justify-center">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-semibold text-krmu-ink">{f.title}</h3>
                  <p className="mt-2 text-xs text-krmu-muted">{f.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Institutional Footer */}
      <footer className="bg-white border-t border-krmu-outline-variant py-4">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <span className="text-xs text-krmu-muted">
            K.R. Mangalam University · Sohna Road, Gurugram
          </span>
          <div className="flex flex-wrap items-center gap-4 text-xs text-krmu-muted">
            <span>Need help? Contact your department office or IT helpdesk.</span>
            <Link to="/privacy" className="hover:text-krmu-navy font-medium">Privacy</Link>
            <Link to="/terms" className="hover:text-krmu-navy font-medium">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
