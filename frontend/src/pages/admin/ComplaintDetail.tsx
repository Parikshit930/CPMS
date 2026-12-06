import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Brain, Paperclip, RefreshCw, AlertTriangle, Clock } from 'lucide-react';
import api, { complaintsApi, usersApi, departmentsApi } from '../../lib/api';
import { useLiveSync, notifyLiveSync } from '../../hooks/useLiveSync';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Select } from '../../components/ui/select';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';

type ComplaintType = {
  id: number;
  complaint_id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  category: number;
  category_name: string;
  department_name?: string;
  student_name: string;
  assigned_department: number | null;
  assigned_department_name?: string;
  assigned_admin: number | null;
  sla_days?: number;
  ml_predicted_category?: number | null;
  ml_predicted_category_name?: string;
  ml_predicted_department_name?: string;
  ml_predicted_priority?: string;
  ml_category_confidence?: number | null;
  ml_priority_confidence?: number | null;
  ml_estimated_hours?: number | null;
  ml_sentiment_score?: number | null;
  ml_escalation_risk?: number | null;
  ml_keywords?: { term: string; impact: number; reason?: string }[];
  similar_complaints?: { id: number; complaint_id: string; title: string; status: string; similarity: number }[];
  attachments?: { id: number; file: string; filename: string; uploaded_at: string }[];
  created_at: string;
  updated_at: string;
  timeline: { action: string; actor_name: string; timestamp: string; note: string }[];
  feedback?: { rating: number; comment: string };
};

export default function AdminComplaintDetail() {
  const { id } = useParams<{ id: string }>();
  const { addToast } = useToast();
  const [complaint, setComplaint] = useState<ComplaintType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [users, setUsers] = useState<{ id: number; full_name: string; role: string }[]>([]);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [assignedDept, setAssignedDept] = useState<number | ''>('');
  const [assignedAdmin, setAssignedAdmin] = useState<number | ''>('');
  const [note, setNote] = useState('');
  const [timelineNote, setTimelineNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const syncForm = (data: ComplaintType) => {
    setComplaint(data);
    setStatus(data.status);
    setPriority(data.priority);
    setAssignedDept(data.assigned_department || '');
    setAssignedAdmin(data.assigned_admin || '');
  };

  const fetchDetail = useCallback((silent = false) => {
    if (!id) return;
    if (!silent) {
      setLoading(true);
      setError(false);
    }
    complaintsApi.get(Number(id))
      .then(({ data }) => {
        if (silent) {
          setComplaint(data);
        } else {
          syncForm(data);
        }
      })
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

  useEffect(() => {
    departmentsApi.list().then(({ data }) => setDepartments(Array.isArray(data) ? data : (data.results || []))).catch(() => {});
    usersApi.list().then(({ data }) => {
      const all = Array.isArray(data) ? data : (data.results || []);
      setUsers(all.filter((u: { role: string }) => u.role === 'dept_admin' || u.role === 'super_admin'));
    }).catch(() => {});
  }, []);

  const handleUpdate = async () => {
    if (!id) return;
    setSubmitting(true);
    try {
      await complaintsApi.update(Number(id), {
        status,
        priority,
        assigned_department: assignedDept || null,
        assigned_admin: assignedAdmin || null,
        note,
      });
      addToast('Complaint updated.', 'success');
      notifyLiveSync();
      const { data } = await complaintsApi.get(Number(id));
      syncForm(data);
      setNote('');
    } catch {
      addToast('Update failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddTimeline = async () => {
    if (!id || !timelineNote.trim()) return;
    setSubmitting(true);
    try {
      await complaintsApi.addTimeline(Number(id), { action: 'Note added', note: timelineNote });
      addToast('Timeline note added.', 'success');
      notifyLiveSync();
      const { data } = await complaintsApi.get(Number(id));
      syncForm(data);
      setTimelineNote('');
    } catch {
      addToast('Failed to add note.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReanalyze = async () => {
    if (!id) return;
    setAnalyzing(true);
    try {
      const { data } = await complaintsApi.reanalyzeMl(Number(id));
      syncForm(data);
      addToast('ML analysis refreshed.', 'success');
    } catch {
      addToast('Failed to run ML analysis.', 'error');
    } finally {
      setAnalyzing(false);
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
        <p className="text-slate-600 dark:text-slate-400">Complaint not found or inaccessible.</p>
        <Link to="/admin/complaints">
          <Button variant="outline">Back to Complaints</Button>
        </Link>
      </div>
    );
  }

  const riskPct = complaint.ml_escalation_risk != null ? Math.round(complaint.ml_escalation_risk * 100) : null;
  const catMismatch =
    complaint.ml_predicted_category && complaint.ml_predicted_category !== complaint.category;

  return (
    <div className="space-y-6">
      <Link to="/admin/complaints" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-primary dark:text-slate-400">
        <ArrowLeft className="h-4 w-4" /> Back to Complaints
      </Link>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl">{complaint.complaint_id}</CardTitle>
            <p className="text-slate-600 dark:text-slate-400 mt-1">{complaint.title}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary uppercase">
                {complaint.status.replace('_', ' ')}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs dark:bg-slate-700 uppercase">
                {complaint.priority}
              </span>
              <span className="text-sm text-slate-500">
                {complaint.category_name} · {complaint.student_name}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{complaint.description}</p>
            {complaint.attachments && complaint.attachments.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
                  <Paperclip className="h-3.5 w-3.5" /> Attachments
                </p>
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
            <p className="text-sm text-slate-500">Created {new Date(complaint.created_at).toLocaleString()}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Update status & assignment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Status</Label>
                <Select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1">
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                  <option value="escalated">Escalated</option>
                </Select>
              </div>
              <div>
                <Label>Priority</Label>
                <Select value={priority} onChange={(e) => setPriority(e.target.value)} className="mt-1">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </Select>
              </div>
            </div>
            <div>
              <Label>Assigned Department</Label>
              <Select value={String(assignedDept)} onChange={(e) => setAssignedDept(e.target.value ? Number(e.target.value) : '')} className="mt-1">
                <option value="">—</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Assigned Admin</Label>
              <Select value={String(assignedAdmin)} onChange={(e) => setAssignedAdmin(e.target.value ? Number(e.target.value) : '')} className="mt-1">
                <option value="">—</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Note (saved to timeline)</Label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="mt-1" placeholder="Optional note for status change" />
            </div>
            <Button onClick={handleUpdate} disabled={submitting}>{submitting ? 'Saving...' : 'Save changes'}</Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* ML Triage & Insights Card */}
      <Card className="border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-br from-white to-emerald-50/30 dark:from-slate-800 dark:to-slate-800/80">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-emerald-600" /> ML Triage & Explainable AI Insights
            </CardTitle>
            <p className="text-xs text-slate-500 mt-1">
              Automated NLP routing, urgency prediction, SLA forecasting, and similarity detection
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handleReanalyze} disabled={analyzing} className="gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${analyzing ? 'animate-spin' : ''}`} />
            {analyzing ? 'Analyzing...' : 'Re-run ML Analysis'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-subtle p-3">
              <p className="text-xs text-slate-500">ML Predicted Category</p>
              <p className="font-semibold text-sm mt-1">
                {complaint.ml_predicted_category_name || '—'}
              </p>
              <p className="text-xs text-emerald-600 mt-0.5">
                {complaint.ml_category_confidence != null ? `${Math.round(complaint.ml_category_confidence * 100)}% confidence` : ''}
                {catMismatch ? ' · Differs from student selection' : ''}
              </p>
            </div>
            <div className="glass-subtle p-3">
              <p className="text-xs text-slate-500">ML Recommended Priority</p>
              <p className="font-semibold text-sm uppercase mt-1 text-amber-600">
                {complaint.ml_predicted_priority || '—'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {complaint.ml_priority_confidence != null ? `${Math.round(complaint.ml_priority_confidence * 100)}% confidence` : ''}
              </p>
            </div>
            <div className="glass-subtle p-3">
              <p className="text-xs text-slate-500 flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Est. Resolution</p>
              <p className="font-semibold text-sm mt-1">
                {complaint.ml_estimated_hours != null ? `~${complaint.ml_estimated_hours} hours` : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Dept SLA: {complaint.sla_days ?? 5} days</p>
            </div>
            <div className="glass-subtle p-3">
              <p className="text-xs text-slate-500 flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" /> Escalation Risk</p>
              <p className={`font-semibold text-sm mt-1 ${riskPct !== null && riskPct >= 60 ? 'text-rose-600' : 'text-emerald-600'}`}>
                {riskPct !== null ? `${riskPct}%` : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Sentiment: {complaint.ml_sentiment_score != null ? complaint.ml_sentiment_score.toFixed(2) : '—'}
              </p>
            </div>
          </div>

          {complaint.ml_keywords && complaint.ml_keywords.length > 0 && (
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">XAI Trigger Keywords</p>
              <div className="flex flex-wrap gap-2">
                {complaint.ml_keywords.map((k, idx) => (
                  <span key={idx} className="rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                    {k.term} {k.reason ? `(${k.reason})` : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {complaint.similar_complaints && complaint.similar_complaints.length > 0 && (
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Similar Historical Complaints (TF-IDF Cosine Similarity)</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {complaint.similar_complaints.map((s) => (
                  <Link
                    key={s.id}
                    to={`/admin/complaints/${s.id}`}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-2.5 text-xs hover:border-emerald-400 transition-colors"
                  >
                    <p className="font-semibold text-primary">{s.complaint_id} · {Math.round(s.similarity * 100)}% match</p>
                    <p className="truncate text-slate-700 dark:text-slate-300 mt-0.5">{s.title}</p>
                    <p className="text-slate-400 capitalize mt-0.5">Status: {s.status.replace('_', ' ')}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Timeline</CardTitle>
          <div className="flex flex-wrap gap-2 mt-2">
            <Textarea value={timelineNote} onChange={(e) => setTimelineNote(e.target.value)} rows={1} placeholder="Add a note..." className="flex-1 min-w-[200px]" />
            <Button variant="outline" onClick={handleAddTimeline} disabled={submitting || !timelineNote.trim()}>Add note</Button>
          </div>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>

      {complaint.feedback && (
        <Card>
          <CardHeader>
            <CardTitle>Student feedback</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Rating: {complaint.feedback.rating}/5</p>
            {complaint.feedback.comment && <p className="text-slate-600 dark:text-slate-400 mt-1">{complaint.feedback.comment}</p>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
