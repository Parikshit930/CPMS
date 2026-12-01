import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Brain,
  RefreshCw,
  Sparkles,
  Target,
  Clock,
  Layers,
  Activity,
  CheckCircle2,
  FlaskConical,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { mlApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { Label } from '../../components/ui/label';

type BenchmarkRow = {
  model: string;
  cv_macro_f1?: number;
  test_accuracy: number;
  test_macro_f1: number;
  test_weighted_f1?: number;
  test_precision?: number;
  test_recall?: number;
};

type InsightsData = {
  trained_at: string;
  dataset: {
    total_samples: number;
    curated_samples: number;
    live_db_samples: number;
    train_samples: number;
    test_samples: number;
    num_categories: number;
    num_departments: number;
  };
  category_classifier: {
    selected_model: string;
    metrics: BenchmarkRow;
    department_accuracy: number;
    department_macro_f1: number;
    benchmarks: BenchmarkRow[];
    per_class_metrics: {
      label: string;
      department: string;
      category: string;
      precision: number;
      recall: number;
      f1_score: number;
      support: number;
    }[];
    department_labels: string[];
    department_confusion_matrix: number[][];
    top_keywords_per_class: Record<string, { term: string; weight: number }[]>;
  };
  priority_classifier: {
    selected_model: string;
    metrics: BenchmarkRow;
    benchmarks: BenchmarkRow[];
    labels: string[];
    confusion_matrix: number[][];
  };
  resolution_regressor: {
    selected_model: string;
    metrics: { model: string; mae_hours: number; rmse_hours: number; r2_score: number };
    benchmarks: { model: string; mae_hours: number; rmse_hours: number; r2_score: number }[];
  };
  topic_clusters: {
    cluster_id: number;
    size: number;
    keywords: string[];
    top_departments: { name: string; count: number }[];
    escalation_rate: number;
  }[];
  live_production_stats?: {
    live_analyzed_count: number;
    category_agreement_rate: number | null;
    priority_agreement_rate: number | null;
    high_escalation_count: number;
    avg_estimated_hours: number | null;
    avg_sentiment_score: number | null;
  };
};

type PlaygroundResult = {
  predicted_category_name: string;
  predicted_department_name: string;
  category_confidence: number;
  top_categories: { category_name: string; department_name: string; confidence: number }[];
  predicted_priority: string;
  priority_confidence: number;
  priority_probabilities: Record<string, number>;
  estimated_resolution_hours: number;
  sla_days: number;
  sla_breach_risk: string;
  sentiment_label: string;
  sentiment_score: number;
  escalation_risk: number;
  xai_keywords: { term: string; impact: number; reason: string }[];
};

const PRESETS = [
  {
    label: 'Electrical Hazard',
    title: 'Sparking switchboard and bare wire in Hostel Room 214',
    description: 'Ceiling fan stopped and wall switchboard sparks dangerously when switched on. Urgent fire risk.',
  },
  {
    label: 'Exam Admit Card',
    title: 'Admit card withheld before tomorrow end-term exam',
    description: 'Hall ticket download fails on portal even though fees are paid and attendance is 85%. Exam is tomorrow.',
  },
  {
    label: 'Double Fee Payment',
    title: 'Semester tuition fee deducted twice via UPI',
    description: 'Payment gateway timed out and charged Rs 45,000 twice from my bank account. Receipt still unpaid.',
  },
  {
    label: 'Library Hours',
    title: 'Extend library reading room hours during exams',
    description: 'Closing at 6 PM is early for hostel students preparing for finals; please extend till 10 PM.',
  },
];

export default function MLStudio() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);

  const [testTitle, setTestTitle] = useState(PRESETS[0].title);
  const [testDesc, setTestDesc] = useState(PRESETS[0].description);
  const [predicting, setPredicting] = useState(false);
  const [predResult, setPredResult] = useState<PlaygroundResult | null>(null);

  const isSuperAdmin = user?.role === 'super_admin';

  const loadInsights = () => {
    setLoading(true);
    mlApi
      .insights()
      .then(({ data: res }) => setData(res))
      .catch(() => addToast('Failed to load ML insights.', 'error'))
      .finally(() => setLoading(false));
  };

  const runPlayground = async (title = testTitle, description = testDesc) => {
    if (title.trim().length + description.trim().length < 8) {
      addToast('Enter at least 8 characters to test.', 'error');
      return;
    }
    setPredicting(true);
    try {
      const { data: res } = await mlApi.predict({ title, description });
      setPredResult(res);
    } catch {
      addToast('Inference failed.', 'error');
    } finally {
      setPredicting(false);
    }
  };

  useEffect(() => {
    let active = true;
    mlApi
      .insights()
      .then(({ data: res }) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) addToast('Failed to load ML insights.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    mlApi
      .predict({ title: PRESETS[0].title, description: PRESETS[0].description })
      .then(({ data: res }) => {
        if (active) setPredResult(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [addToast]);

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      await mlApi.retrain();
      addToast('All ML models retrained with latest dataset & DB records.', 'success');
      loadInsights();
      runPlayground();
    } catch {
      addToast('Retraining failed.', 'error');
    } finally {
      setRetraining(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex justify-center p-12">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  const cat = data.category_classifier;
  const prio = data.priority_classifier;
  const reg = data.resolution_regressor;
  const ds = data.dataset;
  const live = data.live_production_stats;

  const benchmarkChartData = cat.benchmarks.map((b) => ({
    name: b.model.replace(' (Calibrated)', '').replace('Naive Bayes', 'NB'),
    Accuracy: Math.round(b.test_accuracy * 1000) / 10,
    MacroF1: Math.round(b.test_macro_f1 * 1000) / 10,
    CV_F1: b.cv_macro_f1 ? Math.round(b.cv_macro_f1 * 1000) / 10 : 0,
  }));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <Brain className="h-7 w-7 text-emerald-600" />
            ML & AI Intelligence Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Multi-model NLP classification, urgency scoring, SLA regression, XAI keywords & K-Means topic clustering
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Last trained: {new Date(data.trained_at).toLocaleString()} · {ds.total_samples} total samples ({ds.curated_samples} curated + {ds.live_db_samples} live DB · 80/20 stratified split)
          </p>
        </div>
        {isSuperAdmin && (
          <Button onClick={handleRetrain} disabled={retraining} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${retraining ? 'animate-spin' : ''}`} />
            {retraining ? 'Retraining Suite...' : 'Retrain ML Models'}
          </Button>
        )}
      </div>

      {/* Top KPI Cards */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-emerald-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Dept Routing Accuracy</CardTitle>
            <Target className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-600">{(cat.department_accuracy * 100).toFixed(1)}%</p>
            <p className="text-xs text-slate-500 mt-1">{ds.num_departments} campus departments · Macro F1: {(cat.department_macro_f1 * 100).toFixed(1)}%</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-teal-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Category NLP ({ds.num_categories} classes)</CardTitle>
            <Sparkles className="h-4 w-4 text-teal-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-teal-600">{(cat.metrics.test_accuracy * 100).toFixed(1)}%</p>
            <p className="text-xs text-slate-500 mt-1">{cat.selected_model} · F1: {(cat.metrics.test_macro_f1 * 100).toFixed(1)}%</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Priority Predictor</CardTitle>
            <Activity className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-600">{(prio.metrics.test_accuracy * 100).toFixed(1)}%</p>
            <p className="text-xs text-slate-500 mt-1">{prio.selected_model}</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-blue-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Resolution ETA Regressor</CardTitle>
            <Clock className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-blue-600">±{reg.metrics.mae_hours}h MAE</p>
            <p className="text-xs text-slate-500 mt-1">{reg.selected_model} · R²: {reg.metrics.r2_score}</p>
          </CardContent>
        </Card>
      </motion.div>

      {/* Live Inference Playground */}
      <Card className="border-emerald-200 dark:border-emerald-900/60">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-emerald-600" />
            Live ML Inference Playground
          </CardTitle>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Test real-time multi-model predictions on any campus grievance text
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {PRESETS.map((p) => (
              <Button
                key={p.label}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setTestTitle(p.title);
                  setTestDesc(p.description);
                  runPlayground(p.title, p.description);
                }}
              >
                {p.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <Label>Complaint Title</Label>
              <Input value={testTitle} onChange={(e) => setTestTitle(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>Complaint Description</Label>
              <Textarea value={testDesc} onChange={(e) => setTestDesc(e.target.value)} rows={4} className="mt-1" />
            </div>
            <Button onClick={() => runPlayground()} disabled={predicting} className="gap-2">
              <Brain className="h-4 w-4" />
              {predicting ? 'Running Models...' : 'Run ML Inference'}
            </Button>
          </div>

          {predResult && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
                <div>
                  <p className="text-xs text-slate-500">Top Predicted Category</p>
                  <p className="font-semibold text-base text-emerald-700 dark:text-emerald-300">
                    {predResult.predicted_category_name} ({predResult.predicted_department_name})
                  </p>
                </div>
                <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {(predResult.category_confidence * 100).toFixed(1)}% confidence
                </span>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-500">Top-3 Probability Distribution</p>
                {predResult.top_categories.map((tc, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>{tc.category_name} ({tc.department_name})</span>
                      <span className="font-medium">{(tc.confidence * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${Math.min(100, Math.round(tc.confidence * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-white dark:bg-slate-800 p-2.5 border border-slate-200 dark:border-slate-700">
                  <p className="text-slate-500">Priority</p>
                  <p className="font-semibold uppercase text-amber-600 mt-0.5">
                    {predResult.predicted_priority} ({Math.round(predResult.priority_confidence * 100)}%)
                  </p>
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-800 p-2.5 border border-slate-200 dark:border-slate-700">
                  <p className="text-slate-500">ETA</p>
                  <p className="font-semibold mt-0.5">~{predResult.estimated_resolution_hours}h</p>
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-800 p-2.5 border border-slate-200 dark:border-slate-700">
                  <p className="text-slate-500">Escalation Risk</p>
                  <p className={`font-semibold mt-0.5 ${predResult.escalation_risk >= 0.6 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {Math.round(predResult.escalation_risk * 100)}% ({predResult.sentiment_label})
                  </p>
                </div>
              </div>

              {predResult.xai_keywords?.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1.5">Explainable AI (XAI) Trigger Features</p>
                  <div className="flex flex-wrap gap-1.5">
                    {predResult.xai_keywords.map((k, idx) => (
                      <span key={idx} className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2.5 py-0.5 text-xs text-emerald-800 dark:text-emerald-200">
                        {k.term} · {k.reason}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Model Benchmark Comparison */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>NLP Classifier Benchmark (24-Class Category)</CardTitle>
            <p className="text-xs text-slate-500">4-Fold Stratified CV & Held-Out 20% Test Split</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={benchmarkChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis domain={[0, 100]} fontSize={11} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Accuracy" fill="#059669" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="MacroF1" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="CV_F1" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-left text-slate-500">
                    <th className="py-2 pr-2">Model</th>
                    <th className="py-2 px-2">CV F1</th>
                    <th className="py-2 px-2">Accuracy</th>
                    <th className="py-2 px-2">Macro F1</th>
                  </tr>
                </thead>
                <tbody>
                  {cat.benchmarks.map((b) => (
                    <tr key={b.model} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-2 pr-2 font-medium flex items-center gap-1.5">
                        {b.model === cat.selected_model && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                        {b.model}
                      </td>
                      <td className="py-2 px-2">{b.cv_macro_f1 ? `${(b.cv_macro_f1 * 100).toFixed(1)}%` : '—'}</td>
                      <td className="py-2 px-2">{(b.test_accuracy * 100).toFixed(1)}%</td>
                      <td className="py-2 px-2">{(b.test_macro_f1 * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Regression + Live Production Agreement */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Resolution Time Regressor Benchmark</CardTitle>
              <p className="text-xs text-slate-500">Predicting resolution hours from TF-IDF SVD + Urgency Signals + Dept/Category</p>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-left text-slate-500">
                    <th className="py-2 pr-2">Model</th>
                    <th className="py-2 px-2">MAE (hrs)</th>
                    <th className="py-2 px-2">RMSE (hrs)</th>
                    <th className="py-2 px-2">R²</th>
                  </tr>
                </thead>
                <tbody>
                  {reg.benchmarks.map((b) => (
                    <tr key={b.model} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-2 pr-2 font-medium flex items-center gap-1.5">
                        {b.model === reg.selected_model && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                        {b.model}
                      </td>
                      <td className="py-2 px-2">{b.mae_hours}h</td>
                      <td className="py-2 px-2">{b.rmse_hours}h</td>
                      <td className="py-2 px-2">{b.r2_score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Live Production ML Telemetry</CardTitle>
              <p className="text-xs text-slate-500">Agreement between ML triage and submitted student records</p>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <p className="text-xs text-slate-500">Live Complaints Analyzed</p>
                <p className="text-xl font-bold mt-0.5">{live?.live_analyzed_count ?? 0}</p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <p className="text-xs text-slate-500">High Escalation Flagged</p>
                <p className="text-xl font-bold text-rose-600 mt-0.5">{live?.high_escalation_count ?? 0}</p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <p className="text-xs text-slate-500">Category Match Rate</p>
                <p className="text-xl font-bold text-emerald-600 mt-0.5">
                  {live?.category_agreement_rate != null ? `${Math.round(live.category_agreement_rate * 100)}%` : '—'}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <p className="text-xs text-slate-500">Avg Predicted ETA</p>
                <p className="text-xl font-bold mt-0.5">
                  {live?.avg_estimated_hours != null ? `${live.avg_estimated_hours}h` : '—'}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Department Confusion Matrix Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle>Department Routing Confusion Matrix (Test Split)</CardTitle>
          <p className="text-xs text-slate-500">Rows = True Department · Columns = Predicted Department</p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr>
                <th className="p-2 text-left text-slate-500 border-b border-slate-200 dark:border-slate-700">True \ Pred</th>
                {cat.department_labels.map((lbl) => (
                  <th key={lbl} className="p-2 text-center font-medium border-b border-slate-200 dark:border-slate-700 max-w-[90px] truncate" title={lbl}>
                    {lbl.split(' ')[0]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cat.department_confusion_matrix.map((row, rIdx) => (
                <tr key={rIdx} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="p-2 font-medium whitespace-nowrap">{cat.department_labels[rIdx]}</td>
                  {row.map((val, cIdx) => {
                    const isDiag = rIdx === cIdx;
                    const bg =
                      val === 0
                        ? ''
                        : isDiag
                          ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-bold'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 font-medium';
                    return (
                      <td key={cIdx} className={`p-2 text-center rounded ${bg}`}>
                        {val}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Unsupervised K-Means Hotspot Clusters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-emerald-600" />
            Unsupervised K-Means Campus Problem Clusters
          </CardTitle>
          <p className="text-xs text-slate-500">
            Automatic topic clustering over TF-IDF embeddings to surface recurring campus hotspots
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.topic_clusters.map((cl) => (
            <div key={cl.cluster_id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">Cluster #{cl.cluster_id}</span>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs">
                  {cl.size} complaints
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cl.keywords.map((kw) => (
                  <span key={kw} className="rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                    {kw}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                <span>Top: {cl.top_departments.map((d) => d.name).join(', ')}</span>
                <span className={cl.escalation_rate >= 0.25 ? 'text-rose-600 font-medium' : ''}>
                  {Math.round(cl.escalation_rate * 100)}% esc.
                </span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Per-Class Evaluation & Top Keywords */}
      <Card>
        <CardHeader>
          <CardTitle>Per-Category Classification Report & Learned TF-IDF Features</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-left text-slate-500">
                <th className="py-2 pr-3">Department</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 px-2">Precision</th>
                <th className="py-2 px-2">Recall</th>
                <th className="py-2 px-2">F1</th>
                <th className="py-2 pl-3">Top Learned Keywords</th>
              </tr>
            </thead>
            <tbody>
              {cat.per_class_metrics.map((row) => {
                const kws = cat.top_keywords_per_class?.[row.label] || [];
                return (
                  <tr key={row.label} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 pr-3 text-slate-500 whitespace-nowrap">{row.department}</td>
                    <td className="py-2 pr-3 font-medium whitespace-nowrap">{row.category}</td>
                    <td className="py-2 px-2">{(row.precision * 100).toFixed(0)}%</td>
                    <td className="py-2 px-2">{(row.recall * 100).toFixed(0)}%</td>
                    <td className="py-2 px-2 font-semibold text-emerald-600">{(row.f1_score * 100).toFixed(0)}%</td>
                    <td className="py-2 pl-3">
                      <div className="flex flex-wrap gap-1">
                        {kws.slice(0, 4).map((k) => (
                          <span key={k.term} className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px]">
                            {k.term}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
