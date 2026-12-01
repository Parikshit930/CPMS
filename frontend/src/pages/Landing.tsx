import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FileText,
  Shield,
  BarChart3,
  MessageSquare,
  GraduationCap,
  Building2,
  ArrowRight,
  Brain,
  Sparkles,
  Clock,
  Target,
} from 'lucide-react';
import { mlApi } from '../lib/api';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';

const features = [
  { icon: Brain, title: 'ML Auto-Triage', desc: 'Scikit-Learn NLP classifies department & category with explainable keywords.' },
  { icon: FileText, title: 'Smart Reporting', desc: 'Submit complaints with attachments, urgency prediction, and duplicate checks.' },
  { icon: Shield, title: 'Role-Based Security', desc: 'JWT authentication with refresh rotation & scoped permissions.' },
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
  const [summary, setSummary] = useState<PublicMlSummary | null>(null);
  const [demoTitle, setDemoTitle] = useState(DEMO_EXAMPLES[0].title);
  const [demoDesc, setDemoDesc] = useState(DEMO_EXAMPLES[0].description);
  const [demoPred, setDemoPred] = useState<DemoPrediction | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);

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

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-emerald-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 font-body">
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-700/50 dark:bg-slate-900/90 sticky top-0 z-50">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <span className="font-heading text-lg sm:text-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
            KRMU Problem Mgmt
          </span>
          <nav className="flex items-center gap-4 sm:gap-6">
            <a href="#ml-demo" className="text-sm font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400">
              AI Demo
            </a>
            <Link to="/about" className="text-sm font-medium text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors">
              About
            </Link>
            <Link to="/help" className="text-sm font-medium text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors">
              Help
            </Link>
            <Link to="/contact" className="hidden sm:inline text-sm font-medium text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors">
              Contact
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden px-4 py-14 sm:py-22">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mx-auto max-w-4xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-3.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-4">
              <Brain className="h-3.5 w-3.5" /> ML-Powered Smart Campus Grievance Platform
            </span>
            <h1 className="font-heading text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              Report. Track. Resolve.
            </h1>
            <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">Making Campus Life Better with Intelligent Auto-Triage</p>
            <p className="mt-2 text-sm sm:text-base text-slate-500 dark:text-slate-500">KRMU Smart College Problem Management System</p>
          </motion.div>

          {/* Two Portal Cards */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mx-auto max-w-4xl mt-12 grid gap-6 sm:gap-8 sm:grid-cols-2"
          >
            <Link to="/login/student" className="group">
              <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 p-6 sm:p-8 shadow-lg hover:shadow-xl hover:border-emerald-400 dark:hover:border-emerald-600 transition-all duration-300 h-full">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-400/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="relative">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-emerald-500 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                    <GraduationCap className="h-7 w-7 sm:h-8 sm:w-8 text-white" />
                  </div>
                  <h2 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">Student Portal</h2>
                  <p className="mt-2 text-slate-600 dark:text-slate-400">Raise complaints with live AI category & priority suggestions and track resolution.</p>
                  <div className="mt-6 flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                    Sign In / Sign Up <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </Link>

            <Link to="/login/admin" className="group">
              <div className="relative overflow-hidden rounded-2xl border-2 border-amber-200 dark:border-amber-800 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 p-6 sm:p-8 shadow-lg hover:shadow-xl hover:border-amber-400 dark:hover:border-amber-600 transition-all duration-300 h-full">
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-400/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="relative">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-amber-500 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                    <Building2 className="h-7 w-7 sm:h-8 sm:w-8 text-white" />
                  </div>
                  <h2 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">Department Portal</h2>
                  <p className="mt-2 text-slate-600 dark:text-slate-400">Manage complaints, inspect ML Studio benchmarks, and track SLA risks.</p>
                  <div className="mt-6 flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold">
                    Sign In / Register <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>
        </section>

        {/* Live ML Capstone Showcase Section */}
        <section id="ml-demo" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 px-4 py-16">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="text-center max-w-3xl mx-auto">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" /> Live Scikit-Learn ML Pipeline
              </span>
              <h2 className="mt-3 font-heading text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                Interactive AI Complaint Triage Demo
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                Test our trained NLP classifiers, urgency predictor, SLA regressor, and explainable AI keywords right here.
              </p>
            </div>

            {summary && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50/60 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500 flex items-center gap-1"><Target className="h-3.5 w-3.5 text-emerald-600" /> Dept Routing Accuracy</p>
                  <p className="text-2xl font-bold text-emerald-600 mt-1">{(summary.department_accuracy * 100).toFixed(1)}%</p>
                  <p className="text-xs text-slate-500 mt-0.5">{summary.dataset.num_departments} departments</p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50/60 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500 flex items-center gap-1"><Brain className="h-3.5 w-3.5 text-teal-600" /> Category Classifier</p>
                  <p className="text-2xl font-bold text-teal-600 mt-1">{(summary.category_accuracy * 100).toFixed(1)}%</p>
                  <p className="text-xs text-slate-500 mt-0.5">{summary.category_model} ({summary.dataset.num_categories} classes)</p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50/60 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500 flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-blue-600" /> Resolution ETA MAE</p>
                  <p className="text-2xl font-bold text-blue-600 mt-1">±{summary.regressor_mae_hours} hrs</p>
                  <p className="text-xs text-slate-500 mt-0.5">{summary.regressor_model}</p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50/60 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500">Training Corpus</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{summary.dataset.total_samples}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Curated + live DB grievances</p>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50/50 to-white dark:from-slate-800 dark:to-slate-900 p-5 sm:p-8 shadow-md grid gap-6 lg:grid-cols-2">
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
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
                    <div>
                      <p className="text-xs text-slate-500">Predicted Routing</p>
                      <p className="font-semibold text-lg text-emerald-700 dark:text-emerald-300">
                        {demoPred.predicted_category_name} · {demoPred.predicted_department_name}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {Math.round(demoPred.category_confidence * 100)}% match
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
                      <p className="text-slate-500">Priority</p>
                      <p className="font-bold uppercase text-amber-600 mt-1">{demoPred.predicted_priority}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
                      <p className="text-slate-500">Est. Resolution</p>
                      <p className="font-bold mt-1">~{demoPred.estimated_resolution_hours}h</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
                      <p className="text-slate-500">Escalation Risk</p>
                      <p className={`font-bold mt-1 ${demoPred.escalation_risk >= 0.6 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {Math.round(demoPred.escalation_risk * 100)}%
                      </p>
                    </div>
                  </div>
                  {demoPred.xai_keywords?.length > 0 && (
                    <div>
                      <p className="text-xs text-slate-500 mb-1.5">Explainable AI Keywords</p>
                      <div className="flex flex-wrap gap-1.5">
                        {demoPred.xai_keywords.map((k, idx) => (
                          <span key={idx} className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2.5 py-0.5 text-xs text-emerald-800 dark:text-emerald-200">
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

        <section className="border-t border-slate-200 dark:border-slate-700/50 bg-white/50 dark:bg-slate-900/50 px-4 py-16">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-center text-slate-900 dark:text-white">Why use our system?</h2>
            <p className="mx-auto mt-2 max-w-2xl text-center text-slate-600 dark:text-slate-400">
              A single intelligent platform for students and department staff to manage campus issues.
            </p>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
              {features.map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-5 shadow-md hover:shadow-lg hover:border-emerald-200 dark:hover:border-emerald-800 transition-all"
                >
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                    <f.icon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 className="mt-4 font-heading font-semibold text-slate-900 dark:text-white">{f.title}</h3>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{f.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-700/50 bg-slate-50 dark:bg-slate-900/80 px-4 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <span className="font-heading font-semibold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
            KRMU Problem Mgmt
          </span>
          <div className="flex gap-6">
            <Link to="/privacy" className="text-sm text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400">Privacy</Link>
            <Link to="/terms" className="text-sm text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
