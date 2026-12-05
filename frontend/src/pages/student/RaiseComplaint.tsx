import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { notifyLiveSync } from '../../hooks/useLiveSync';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Brain,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Paperclip,
  X,
  Wand2,
} from 'lucide-react';
import { complaintsApi, categoriesApi, mlApi } from '../../lib/api';
import { useToast } from '../../components/Toast';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import { Select } from '../../components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';

const schema = z.object({
  category: z.coerce.number().min(1, 'Please select a category'),
  sub_category: z.string().optional(),
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  priority: z.enum(['critical', 'high', 'medium', 'low']),
  is_anonymous: z.boolean().optional(),
});

type FormData = z.infer<typeof schema>;

type MlPrediction = {
  predicted_category_id?: number | null;
  predicted_category_name: string;
  predicted_department_name: string;
  category_confidence: number;
  top_categories: {
    category_id?: number | null;
    category_name: string;
    department_name: string;
    confidence: number;
  }[];
  predicted_priority: 'critical' | 'high' | 'medium' | 'low';
  priority_confidence: number;
  estimated_resolution_hours: number;
  sla_days: number;
  sla_breach_risk: string;
  sentiment_score: number;
  sentiment_label: string;
  escalation_risk: number;
  xai_keywords: { term: string; impact: number; reason: string }[];
  similar_complaints: {
    id: number;
    complaint_id: string;
    title: string;
    status: string;
    similarity: number;
  }[];
};

const priorities = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

export default function RaiseComplaint() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [categories, setCategories] = useState<{ id: number; name: string; department_name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [files, setFiles] = useState<File[]>([]);
  const [mlPred, setMlPred] = useState<MlPrediction | null>(null);
  const [mlLoading, setMlLoading] = useState(false);

  useEffect(() => {
    categoriesApi
      .list()
      .then(({ data }) => setCategories(Array.isArray(data) ? data : data.results || []))
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<FormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(schema) as any,
    defaultValues: { category: 0, priority: 'medium', is_anonymous: false, sub_category: '', title: '', description: '' },
  });

  const watchedTitle = watch('title');
  const watchedDesc = watch('description');
  const watchedCat = watch('category');
  const watchedPriority = watch('priority');
  const watchedAnon = watch('is_anonymous');
  const watchedSub = watch('sub_category');

  // Live debounced ML prediction as user describes their problem
  useEffect(() => {
    const combined = `${watchedTitle || ''} ${watchedDesc || ''}`.trim();
    if (combined.length < 12) {
      setMlPred(null);
      return;
    }
    const timer = setTimeout(() => {
      setMlLoading(true);
      mlApi
        .predict({
          title: watchedTitle || '',
          description: watchedDesc || '',
          category: Number(watchedCat) > 0 ? Number(watchedCat) : undefined,
          priority: watchedPriority,
        })
        .then(({ data }) => setMlPred(data))
        .catch(() => {})
        .finally(() => setMlLoading(false));
    }, 450);
    return () => clearTimeout(timer);
  }, [watchedTitle, watchedDesc, watchedCat, watchedPriority]);

  const applyMlSuggestions = () => {
    if (!mlPred) return;
    if (mlPred.predicted_category_id) {
      setValue('category', mlPred.predicted_category_id, { shouldValidate: true });
    }
    if (mlPred.predicted_priority) {
      setValue('priority', mlPred.predicted_priority, { shouldValidate: true });
    }
    addToast(
      `Applied AI suggestion: ${mlPred.predicted_category_name} (${mlPred.predicted_department_name}) · ${mlPred.predicted_priority.toUpperCase()}`,
      'success'
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (files.length + selected.length > 5) {
      addToast('Maximum 5 attachments allowed.', 'error');
      return;
    }
    const valid = selected.filter((f) => {
      if (f.size > 5 * 1024 * 1024) {
        addToast(`${f.name} exceeds 5MB limit.`, 'error');
        return false;
      }
      return true;
    });
    setFiles((prev) => [...prev, ...valid]);
    e.target.value = '';
  };

  const goStep2 = async () => {
    const ok = await trigger(['title', 'description']);
    if (ok) setStep(2);
  };

  const goStep3 = async () => {
    const ok = await trigger(['category', 'priority']);
    if (ok) setStep(3);
  };

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('category', String(data.category));
      formData.append('title', data.title);
      formData.append('description', data.description);
      formData.append('priority', data.priority);
      formData.append('is_anonymous', String(Boolean(data.is_anonymous)));
      if (data.sub_category?.trim()) {
        formData.append('sub_category', data.sub_category.trim());
      }
      files.forEach((f) => formData.append('attachments', f));

      const { data: res } = await complaintsApi.create(formData);
      notifyLiveSync();
      addToast('Complaint submitted and auto-triaged by ML.', 'success');
      const complaintId = (res as { id?: number }).id;
      if (complaintId != null) {
        navigate(`/student/complaints/${complaintId}`);
      } else {
        navigate('/student/complaints');
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: Record<string, unknown> }; message?: string };
      let msg = 'Submission failed';
      if (e?.response?.data) {
        const d = e.response.data as Record<string, unknown>;
        if (typeof d.detail === 'string') msg = d.detail;
        else
          msg = Object.entries(d)
            .map(([, v]) => (Array.isArray(v) ? v.join(', ') : String(v)))
            .join(' ');
      } else if (e?.message) msg = e.message;
      addToast(String(msg), 'error');
    } finally {
      setLoading(false);
    }
  };

  const selectedCategoryObj = categories.find((c) => c.id === Number(watchedCat));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-bold">Raise Complaint</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Describe your issue first — our ML Triage Assistant will predict category, priority, and resolution ETA.
          </p>
        </div>
      </div>

      <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`h-2 flex-1 rounded-full transition-colors ${step >= s ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-700'}`}
          />
        ))}
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Step {step} of 3</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {step === 1 && 'Describe your issue & attach supporting files'}
              {step === 2 && 'Confirm department category, priority & privacy'}
              {step === 3 && 'Review your complaint and submit'}
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {step === 1 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                  <div>
                    <Label htmlFor="title">Title</Label>
                    <Input
                      id="title"
                      {...register('title')}
                      className="mt-1"
                      placeholder="e.g. WiFi disconnecting repeatedly in Hostel Block B"
                    />
                    {errors.title && <p className="text-sm text-destructive mt-1">{errors.title.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      {...register('description')}
                      className="mt-1"
                      rows={5}
                      placeholder="Describe location, urgency, and details clearly..."
                    />
                    {errors.description && <p className="text-sm text-destructive mt-1">{errors.description.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="sub_category">Sub-category / Location (optional)</Label>
                    <Input
                      id="sub_category"
                      {...register('sub_category')}
                      className="mt-1"
                      placeholder="e.g. Room 214, Block A Lab"
                    />
                  </div>
                  <div>
                    <Label htmlFor="attachments">Attachments (optional, max 5 files, 5MB each)</Label>
                    <div className="mt-1 flex items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                        <Paperclip className="h-4 w-4 text-primary" />
                        <span>Add image / PDF / doc</span>
                        <input
                          id="attachments"
                          type="file"
                          multiple
                          accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.doc,.docx"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {files.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {files.map((f, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-md bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs"
                          >
                            <span className="truncate">{f.name} ({Math.round(f.size / 1024)} KB)</span>
                            <button
                              type="button"
                              onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-slate-500 hover:text-destructive ml-2"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex justify-end">
                    <Button type="button" onClick={goStep2}>Next: Category & Priority</Button>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                  {mlPred && (
                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs sm:text-sm">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <Sparkles className="h-4 w-4" /> AI Recommends: {mlPred.predicted_category_name} ({mlPred.predicted_department_name}) · {mlPred.predicted_priority.toUpperCase()}
                        </span>
                        <span className="text-slate-600 dark:text-slate-400">
                          Confidence: {Math.round(mlPred.category_confidence * 100)}%
                        </span>
                      </div>
                      <Button type="button" size="sm" variant="outline" onClick={applyMlSuggestions} className="gap-1.5">
                        <Wand2 className="h-3.5 w-3.5" /> Apply AI Suggestion
                      </Button>
                    </div>
                  )}
                  <div>
                    <Label htmlFor="category">Category</Label>
                    <Select id="category" {...register('category')} className="mt-1">
                      <option value="0">Select category</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.department_name})
                        </option>
                      ))}
                    </Select>
                    {errors.category && <p className="text-sm text-destructive mt-1">{errors.category.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="priority">Priority</Label>
                    <Select id="priority" {...register('priority')} className="mt-1">
                      {priorities.map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="anon" {...register('is_anonymous')} className="h-4 w-4 rounded" />
                    <Label htmlFor="anon">Submit anonymously (your identity will be hidden from department staff)</Label>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setStep(1)}>Back</Button>
                    <Button type="button" onClick={goStep3}>Next: Review</Button>
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-3 text-sm">
                    <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
                      <span className="font-semibold text-base">{watchedTitle}</span>
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary uppercase">
                        {watchedPriority}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{watchedDesc}</p>
                    <div className="grid gap-2 sm:grid-cols-2 text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <div>
                        <span className="font-medium">Category:</span>{' '}
                        {selectedCategoryObj ? `${selectedCategoryObj.name} (${selectedCategoryObj.department_name})` : '—'}
                      </div>
                      <div>
                        <span className="font-medium">Sub-category:</span> {watchedSub || '—'}
                      </div>
                      <div>
                        <span className="font-medium">Privacy:</span> {watchedAnon ? 'Anonymous' : 'Standard (Named)'}
                      </div>
                      <div>
                        <span className="font-medium">Attachments:</span> {files.length} file(s)
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setStep(2)}>Back</Button>
                    <Button type="submit" disabled={loading}>{loading ? 'Submitting...' : 'Submit Complaint'}</Button>
                  </div>
                </motion.div>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Live ML Smart Triage Sidebar */}
        <Card className="h-fit border-emerald-200/80 dark:border-emerald-900/60 bg-gradient-to-b from-white to-emerald-50/40 dark:from-slate-800 dark:to-slate-800/80">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Brain className="h-5 w-5 text-emerald-600" />
              Live ML Smart Triage
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time Scikit-Learn NLP & SLA forecasting
            </p>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {mlLoading && (
              <div className="flex items-center gap-2 text-xs text-emerald-600">
                <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
                Analyzing complaint text...
              </div>
            )}
            {!mlPred && !mlLoading && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Start typing your title & description (12+ chars) to see instant category routing, urgency prediction, ETA, and duplicate check.
              </p>
            )}
            {mlPred && (
              <div className="space-y-3">
                <div className="glass-subtle p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Predicted Routing</span>
                    <span className="font-semibold text-emerald-600">{Math.round(mlPred.category_confidence * 100)}% conf</span>
                  </div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {mlPred.predicted_category_name}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Dept: {mlPred.predicted_department_name}
                  </p>
                  {mlPred.predicted_category_id && Number(watchedCat) !== mlPred.predicted_category_id && (
                    <Button type="button" size="sm" variant="outline" onClick={applyMlSuggestions} className="w-full mt-2 h-8 text-xs gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Use Suggested Category & Priority
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-white dark:bg-slate-900/60 p-2.5 border border-slate-200/80 dark:border-slate-700">
                    <p className="text-[11px] text-slate-500">Predicted Priority</p>
                    <p className="font-semibold uppercase text-xs mt-0.5 text-amber-600">
                      {mlPred.predicted_priority} ({Math.round(mlPred.priority_confidence * 100)}%)
                    </p>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-slate-900/60 p-2.5 border border-slate-200/80 dark:border-slate-700">
                    <p className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" /> Est. Resolution
                    </p>
                    <p className="font-semibold text-xs mt-0.5">
                      ~{mlPred.estimated_resolution_hours} hrs
                    </p>
                  </div>
                </div>

                <div className="rounded-lg bg-white dark:bg-slate-900/60 p-2.5 border border-slate-200/80 dark:border-slate-700">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Sentiment & Risk</span>
                    <span className="font-medium">{mlPred.sentiment_label} · {Math.round(mlPred.escalation_risk * 100)}% risk</span>
                  </div>
                </div>

                {mlPred.xai_keywords?.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      XAI Trigger Signals
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {mlPred.xai_keywords.map((k, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-200"
                        >
                          {k.term}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {mlPred.similar_complaints?.length > 0 && (
                  <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1.5">
                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5" /> Similar Past Complaints
                    </p>
                    {mlPred.similar_complaints.map((s) => (
                      <Link
                        key={s.id}
                        to={`/student/complaints/${s.id}`}
                        className="block text-xs text-slate-700 dark:text-slate-300 hover:underline truncate"
                      >
                        {s.complaint_id}: {s.title} ({Math.round(s.similarity * 100)}% match)
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
