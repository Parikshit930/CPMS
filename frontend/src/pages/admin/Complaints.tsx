import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, Search } from 'lucide-react';
import { complaintsApi } from '../../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';

interface ComplaintRow {
  id: number;
  complaint_id: string;
  title: string;
  status: string;
  priority: string;
  category_name: string;
  student_name: string;
  created_at: string;
}

const statusColors: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-accent/20 text-accent',
  resolved: 'bg-success/20 text-success',
  closed: 'bg-slate-100 text-slate-600',
  escalated: 'bg-warning/20 text-warning',
};

export default function AdminComplaints() {
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const params: Record<string, string> = {};
    if (statusFilter) params.status = statusFilter;
    complaintsApi.list(params)
      .then((res) => {
        const d = res.data;
        setComplaints(Array.isArray(d) ? d : (d.results || []));
      })
      .catch(() => setComplaints([]))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  const filtered = complaints.filter(
    (c) => !search || c.title.toLowerCase().includes(search.toLowerCase()) || c.complaint_id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Department Complaints</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Complaints assigned to your department. Update status to In Progress, Resolved, or Closed.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>All complaints</CardTitle>
          <div className="flex flex-wrap gap-4 mt-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40">
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
              <option value="escalated">Escalated</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading && (
            <div className="flex justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          )}
          {!loading && filtered.length === 0 && (
            <div className="text-center py-12 px-4">
              <p className="text-slate-600 dark:text-slate-400">No complaints in your department yet.</p>
              <p className="text-sm text-slate-500 dark:text-slate-500 mt-1">Complaints will appear here when students submit issues related to your department.</p>
            </div>
          )}
          {!loading && filtered.length > 0 && (
            <div className="space-y-3">
              {filtered.map((c, i) => (
                <motion.div key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <Link to={`/admin/complaints/${c.id}`}>
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 p-4 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50">
                      <div className="flex items-center gap-3">
                        <FileText className="h-5 w-5 text-primary" />
                        <div>
                          <p className="font-medium">{c.complaint_id} — {c.title}</p>
                          <p className="text-sm text-slate-600 dark:text-slate-400">{c.category_name} · {c.student_name}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2 py-1 text-xs font-medium ${statusColors[c.status] || 'bg-slate-100'}`}>
                          {c.status.replace('_', ' ')}
                        </span>
                        <span className="text-sm text-slate-500">{new Date(c.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
