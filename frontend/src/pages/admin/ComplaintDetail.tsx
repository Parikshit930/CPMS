import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { complaintsApi, usersApi, departmentsApi } from '../../lib/api';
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
  category_name: string;
  student_name: string;
  assigned_department: number | null;
  assigned_admin: number | null;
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
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [users, setUsers] = useState<{ id: number; full_name: string }[]>([]);
  const [status, setStatus] = useState('');
  const [assignedDept, setAssignedDept] = useState<number | ''>('');
  const [assignedAdmin, setAssignedAdmin] = useState<number | ''>('');
  const [note, setNote] = useState('');
  const [timelineNote, setTimelineNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    complaintsApi.get(Number(id))
      .then(({ data }) => {
        setComplaint(data);
        setStatus(data.status);
        setAssignedDept(data.assigned_department || '');
        setAssignedAdmin(data.assigned_admin || '');
      })
      .catch(() => addToast('Complaint not found', 'error'))
      .finally(() => setLoading(false));
  }, [id, addToast]);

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
        assigned_department: assignedDept || null,
        assigned_admin: assignedAdmin || null,
        note,
      });
      addToast('Complaint updated.', 'success');
      const { data } = await complaintsApi.get(Number(id));
      setComplaint(data);
      setStatus(data.status);
      setAssignedDept(data.assigned_department || '');
      setAssignedAdmin(data.assigned_admin || '');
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
      const { data } = await complaintsApi.get(Number(id));
      setComplaint(data);
      setTimelineNote('');
    } catch {
      addToast('Failed to add note.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !complaint) {
    return (
      <div className="flex justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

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
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">{complaint.status.replace('_', ' ')}</span>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-xs dark:bg-slate-700">{complaint.priority}</span>
              <span className="text-sm text-slate-500">{complaint.category_name} · {complaint.student_name}</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-slate-600 dark:text-slate-400">{complaint.description}</p>
            <p className="text-sm text-slate-500">Created {new Date(complaint.created_at).toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Update status & assignment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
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
              <Label>Note (for timeline)</Label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="mt-1" placeholder="Optional note for status change" />
            </div>
            <Button onClick={handleUpdate} disabled={submitting}>{submitting ? 'Saving...' : 'Save changes'}</Button>
          </CardContent>
        </Card>
      </motion.div>
      <Card>
        <CardHeader>
          <CardTitle>Timeline</CardTitle>
          <div className="flex gap-2 mt-2">
            <Textarea value={timelineNote} onChange={(e) => setTimelineNote(e.target.value)} rows={1} placeholder="Add a note..." className="flex-1" />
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
