import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, MessageSquare, Brain, Paperclip, Clock } from 'lucide-react';
import api, { complaintsApi } from '../../lib/api';
import { useLiveSync, notifyLiveSync } from '../../hooks/useLiveSync';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Textarea } from '../../components/ui/textarea';
import { Label } from '../../components/ui/label';
import { Select } from '../../components/ui/select';

type ComplaintDetailType = {
  id: number;
  complaint_id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  category_name: string;
  department_name?: string;
  assigned_department_name?: string;
  student_name: string;
  sla_days?: number;
  ml_predicted_category_name?: string;
  ml_predicted_priority?: string;
  ml_category_confidence?: number;
  ml_estimated_hours?: number;
  ml_sentiment_score?: number;
  ml_escalation_risk?: number;
  ml_keywords?: { term: string; impact: number; reason?: string }[];
  attachments?: { id: number; file: string; filename: string; uploaded_at: string }[];
  created_at: string;
  updated_at: string;
  timeline: { action: string; actor_name: string; timestamp: string; note: string }[];
  feedback?: { rating: number; comment: string };
};

export default function ComplaintDetail() {
  const { id } = useParams<{ id: string }>();
  const { addToast } = useToast();
  const [complaint, setComplaint] = useState<ComplaintDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchDetail = useCallback((silent = false) => {
    if (!id) return;
    if (!silent) {
      setLoading(true);
      setError(false);
    }
    complaintsApi.get(Number(id))
      .then(({ data }) => setComplaint(data))
      .catch(() => {
        if (!silent) {
          setError(true);
          addToast('Complaint not found', 'error');
        }
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, [id, addToast]);

  useEffect(() => {
    fetchDetail(false);
  }, [fetchDetail]);

  useLiveSync(() => fetchDetail(true), { enabled: Boolean(id) });

  const handleFeedback = async () => {
    if (!id) return;
    setSubmitting(true);
    try {
      await complaintsApi.feedback(Number(id), { rating, comment });
      addToast('Thank you for your feedback!', 'success');
      setFeedbackOpen(false);
      notifyLiveSync();
      fetchDetail(true);
      const { data } = await complaintsApi.get(Number(id));
      setComplaint(data);
    } catch {
      addToast('Failed to submit feedback', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !complaint) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-slate-600 dark:text-slate-400">Complaint not found or you do not have access.</p>
        <Link to="/student/complaints">
          <Button variant="outline">Back to My Complaints</Button>
        </Link>
      </div>
    );
  }

  const canGiveFeedback = (complaint.status === 'resolved' || complaint.status === 'closed') && !complaint.feedback;

  return (
    <div className="space-y-6">
      <Link to="/student/complaints" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-primary dark:text-slate-400">
        <ArrowLeft className="h-4 w-4" /> Back to My Complaints
      </Link>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <CardTitle className="font-heading text-xl">{complaint.complaint_id}</CardTitle>
                <p className="text-slate-600 dark:text-slate-400 mt-1">{complaint.title}</p>
                <div className="mt-2 flex flex-wrap gap-2 items-center">
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary uppercase">
                    {complaint.status.replace('_', ' ')}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs dark:bg-slate-700 uppercase">
                    {complaint.priority}
                  </span>
                  <span className="text-sm text-slate-500">
                    {complaint.category_name} · {complaint.assigned_department_name || complaint.department_name}
                  </span>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h4 className="font-medium text-slate-700 dark:text-slate-300">Description</h4>
              <p className="mt-1 text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{complaint.description}</p>
            </div>

            {complaint.ml_estimated_hours != null && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300 mb-2">
                  <Brain className="h-4 w-4" /> AI Triage & Resolution Forecast
                </div>
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Clock className="h-4 w-4 text-emerald-600" />
                    <span>Est. Resolution: <strong>~{complaint.ml_estimated_hours} hrs</strong></span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Department SLA: <strong>{complaint.sla_days ?? 5} days</strong>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    AI Confidence: <strong>{complaint.ml_category_confidence != null ? `${Math.round(complaint.ml_category_confidence * 100)}%` : '—'}</strong>
                  </div>
                </div>
              </div>
            )}

            {complaint.attachments && complaint.attachments.length > 0 && (
              <div>
                <h4 className="font-medium text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
                  <Paperclip className="h-4 w-4" /> Attachments
                </h4>
                <div className="flex flex-wrap gap-2">
                  {complaint.attachments.map((att) => (
                    <button
                      key={att.id}
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await api.get(`/attachments/${att.id}/`, { responseType: 'blob' });
                          const url = URL.createObjectURL(res.data);
                          window.open(url, '_blank', 'noopener,noreferrer');
                          setTimeout(() => URL.revokeObjectURL(url), 60000);
                        } catch {
                          addToast('Unable to open attachment', 'error');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-primary hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Paperclip className="h-3.5 w-3.5" /> {att.filename || 'Attachment'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="text-sm text-slate-500">
              Created {new Date(complaint.created_at).toLocaleString()} · Updated {new Date(complaint.updated_at).toLocaleString()}
            </div>

            <div>
              <h4 className="font-medium text-slate-700 dark:text-slate-300 mb-2">Timeline</h4>
              <div className="space-y-3">
                {complaint.timeline?.length ? complaint.timeline.map((t, i) => (
                  <div key={i} className="flex gap-3 border-l-2 border-primary/30 pl-4">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{t.action}</p>
                      {t.note && <p className="text-sm text-slate-600 dark:text-slate-400">{t.note}</p>}
                      <p className="text-xs text-slate-500">{t.actor_name} · {new Date(t.timestamp).toLocaleString()}</p>
                    </div>
                  </div>
                )) : <p className="text-sm text-slate-500">No timeline entries yet.</p>}
              </div>
            </div>

            {complaint.feedback && (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-4">
                <h4 className="font-medium flex items-center gap-2"><MessageSquare className="h-4 w-4" /> Your feedback</h4>
                <p className="mt-1">Rating: {complaint.feedback.rating}/5</p>
                {complaint.feedback.comment && <p className="text-sm text-slate-600 dark:text-slate-400">{complaint.feedback.comment}</p>}
              </div>
            )}
            {canGiveFeedback && !feedbackOpen && (
              <Button onClick={() => setFeedbackOpen(true)} className="gap-2">
                <MessageSquare className="h-4 w-4" /> Give Feedback
              </Button>
            )}
            {canGiveFeedback && feedbackOpen && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-4 space-y-4">
                <div>
                  <Label>Rating (1-5)</Label>
                  <Select value={String(rating)} onChange={(e) => setRating(Number(e.target.value))} className="mt-1 w-32">
                    {[1, 2, 3, 4, 5].map((r) => <option key={r} value={r}>{r} Star{r > 1 ? 's' : ''}</option>)}
                  </Select>
                </div>
                <div>
                  <Label>Comment (optional)</Label>
                  <Textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} className="mt-1" />
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleFeedback} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Feedback'}</Button>
                  <Button variant="outline" onClick={() => setFeedbackOpen(false)}>Cancel</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
