import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, TrendingUp, AlertCircle, CheckCircle, Brain, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { dashboardApi } from '../../lib/api';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';

type Stats = { total: number; by_status: Record<string, number>; ml_high_risk_open?: number };
const STATUS_COLORS: Record<string, string> = {
  pending: '#F59E0B', in_progress: '#3B82F6', resolved: '#059669', closed: '#64748b', escalated: '#E11D48',
};

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    dashboardApi.stats().then(({ data }) => setStats(data)).catch(() => setStats({ total: 0, by_status: {} })).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center p-12"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  const byStatus = stats?.by_status || {};
  const pieEntries = Object.entries(byStatus).filter(([, value]) => value > 0);
  const pieData = pieEntries.map(([key, value]) => ({ key, name: key.replace('_', ' '), value }));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Department Dashboard</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Overview of complaints & ML risk alerts</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/ml-studio">
            <Button variant="outline" className="gap-2">
              <Brain className="h-4 w-4 text-emerald-600" /> ML & AI Studio
            </Button>
          </Link>
          <Link to="/admin/complaints">
            <Button className="gap-2 bg-amber-600 hover:bg-amber-700 text-white">Manage Complaints</Button>
          </Link>
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="hover:shadow-lg transition-shadow border-l-4 border-l-amber-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">Total</CardTitle>
            <FileText className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent><p className="text-2xl font-bold">{stats?.total ?? 0}</p></CardContent>
        </Card>
        <Card className="hover:shadow-lg transition-shadow border-l-4 border-l-orange-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">Pending</CardTitle>
            <AlertCircle className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent><p className="text-2xl font-bold text-orange-600">{byStatus.pending ?? 0}</p></CardContent>
        </Card>
        <Card className="hover:shadow-lg transition-shadow border-l-4 border-l-blue-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">In Progress</CardTitle>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent><p className="text-2xl font-bold text-blue-600">{byStatus.in_progress ?? 0}</p></CardContent>
        </Card>
        <Card className="hover:shadow-lg transition-shadow border-l-4 border-l-green-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">Resolved</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent><p className="text-2xl font-bold text-green-600">{byStatus.resolved ?? 0}</p></CardContent>
        </Card>
        <Card className="hover:shadow-lg transition-shadow border-l-4 border-l-rose-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">ML High Risk</CardTitle>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </CardHeader>
          <CardContent><p className="text-2xl font-bold text-rose-600">{stats?.ml_high_risk_open ?? 0}</p></CardContent>
        </Card>
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
        <Card>
          <CardHeader><CardTitle>Complaints by status</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                      {pieData.map((entry, i) => <Cell key={i} fill={STATUS_COLORS[entry.key] || '#64748b'} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-center text-slate-500 py-12">No data yet</p>}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
