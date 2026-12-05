import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, Search, AlertTriangle, Clock } from 'lucide-react';
import { complaintsApi } from '../../lib/api';
import { useLiveSync } from '../../hooks/useLiveSync';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Button } from '../../components/ui/button';

interface ComplaintRow {
  id: number;
  complaint_id: string;
  title: string;
  status: string;
  priority: string;
  category_name: string;
  assigned_department_name?: string;
  student_name: string;
  ml_predicted_priority?: string;
  ml_escalation_risk?: number | null;
  ml_estimated_hours?: number | null;
  created_at: string;
}

const statusColors: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  in_progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  resolved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  closed: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400',
  escalated: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
};

export default function AdminComplaints() {
  const [complaints, setComplaints] = useState<ComplaintRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [highRiskOnly, setHighRiskOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);

  const fetchComplaints = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    const params: Record<string, string | number> = { page };
    if (statusFilter) params.status = statusFilter;
    if (priorityFilter) params.priority = priorityFilter;
    if (highRiskOnly) params.ml_high_risk = 'true';
    if (search.trim()) params.search = search.trim();

    complaintsApi.list(params)
      .then((res) => {
        const d = res.data;
        if (Array.isArray(d)) {
          setComplaints(d);
          setTotalCount(d.length);
          setHasNext(false);
        } else {
          setComplaints(d.results || []);
          setTotalCount(d.count ?? (d.results?.length || 0));
          setHasNext(Boolean(d.next));
        }
      })
      .catch(() => {
        if (!silent) {
          setComplaints([]);
          setTotalCount(0);
          setHasNext(false);
        }
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, [statusFilter, priorityFilter, highRiskOnly, search, page]);

  useEffect(() => {
    const timer = setTimeout(() => fetchComplaints(false), 250);
    return () => clearTimeout(timer);
  }, [fetchComplaints]);

  useLiveSync(() => fetchComplaints(true));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Complaints Management</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Prioritized with ML escalation risk & resolution forecasting. Update status, reassign, or add notes.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>All complaints</span>
            <span className="text-xs font-normal text-slate-500">{totalCount} total</span>
          </CardTitle>
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search ID, title, category..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-full sm:w-40">
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
              <option value="escalated">Escalated</option>
            </Select>
            <Select value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }} className="w-full sm:w-36">
              <option value="">All priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
            <Button
              type="button"
              size="sm"
              variant={highRiskOnly ? 'destructive' : 'outline'}
              onClick={() => { setHighRiskOnly((v) => !v); setPage(1); }}
              className="gap-1.5"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              ML High Risk
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading && (
            <div className="flex justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          )}
          {!loading && complaints.length === 0 && (
            <div className="text-center py-12 px-4">
              <p className="text-slate-600 dark:text-slate-400">No complaints match your filters.</p>
            </div>
          )}
          {!loading && complaints.length > 0 && (
            <div className="space-y-3">
              {complaints.map((c, i) => {
                const riskPct = c.ml_escalation_risk != null ? Math.round(c.ml_escalation_risk * 100) : null;
                return (
                  <motion.div key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                    <Link to={`/admin/complaints/${c.id}`}>
                      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 p-4 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50 transition-colors">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="font-medium truncate">{c.complaint_id} — {c.title}</p>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                              {c.category_name}{c.assigned_department_name ? ` (${c.assigned_department_name})` : ''} · {c.student_name}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {riskPct !== null && riskPct >= 60 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 dark:bg-rose-900/40 px-2 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                              <AlertTriangle className="h-3 w-3" /> {riskPct}% ML Risk
                            </span>
                          )}
                          {c.ml_estimated_hours != null && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                              <Clock className="h-3 w-3" /> ~{c.ml_estimated_hours}h
                            </span>
                          )}
                          <span className="rounded-full bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-xs uppercase">
                            {c.priority}
                          </span>
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusColors[c.status] || 'bg-slate-100'}`}>
                            {c.status.replace('_', ' ')}
                          </span>
                          <span className="text-xs text-slate-500">{new Date(c.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
              {(page > 1 || hasNext) && (
                <div className="flex items-center justify-between pt-4">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <span className="text-xs text-slate-500">Page {page}</span>
                  <Button variant="outline" size="sm" disabled={!hasNext} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
