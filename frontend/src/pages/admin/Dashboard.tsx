import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, TrendingUp, AlertCircle, CheckCircle, Brain, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { StaggerGrid, StaggerItem } from '../../components/ui/motion';
import { dashboardApi } from '../../lib/api';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';

type Stats = { total: number; by_status: Record<string, number>; ml_high_risk_open?: number };
const STATUS_COLORS: Record<string, string> = {
  pending: '#805600',
  in_progress: '#0B1F3A',
  resolved: '#146C43',
  closed: '#75777E',
  escalated: '#BA1A1A',
};

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    dashboardApi.stats().then(({ data }) => setStats(data)).catch(() => setStats({ total: 0, by_status: {} })).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#805600] dark:border-[#F7BC62] border-t-transparent" />
      </div>
    );
  }
  const byStatus = stats?.by_status || {};
  const pieEntries = Object.entries(byStatus).filter(([, value]) => value > 0);
  const pieData = pieEntries.map(([key, value]) => ({ key, name: key.replace('_', ' '), value }));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C4C6CE]/60 dark:border-[#44474D] pb-5">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">
            Department Dashboard
          </h1>
          <p className="text-sm text-[#44474D] dark:text-[#C4C6CE] mt-1">
            Overview of complaints, SLA status &amp; ML risk alerts
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/admin/ml-studio">
            <Button variant="outline" className="gap-2">
              <Brain className="h-4 w-4 text-[#805600] dark:text-[#F7BC62]" /> ML &amp; AI Studio
            </Button>
          </Link>
          <Link to="/admin/complaints">
            <Button variant="accent" className="gap-2">Manage Complaints</Button>
          </Link>
        </div>
      </div>

      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#4C1D95]/80 dark:text-[#C4B5FD]">Total</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-[0_6px_16px_rgba(99,102,241,0.35)] flex items-center justify-center">
                <FileText className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#4F46E5] dark:text-[#A78BFA]">{stats?.total ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#F59E0B] to-[#EC4899]" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#92400E] dark:text-[#FCD34D]">Pending</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#EC4899] text-white shadow-[0_6px_16px_rgba(245,158,11,0.35)] flex items-center justify-center">
                <AlertCircle className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#D97706] dark:text-[#FBBF24]">{byStatus.pending ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#06B6D4] to-[#3B82F6]" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#155E75] dark:text-[#67E8F9]">In Progress</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-[#06B6D4] to-[#3B82F6] text-white shadow-[0_6px_16px_rgba(6,182,212,0.35)] flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#0891B2] dark:text-[#22D3EE]">{byStatus.in_progress ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#10B981] to-[#14B8A6]" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">Resolved</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-[#10B981] to-[#14B8A6] text-white shadow-[0_6px_16px_rgba(16,185,129,0.35)] flex items-center justify-center">
                <CheckCircle className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#059669] dark:text-[#34D399]">{byStatus.resolved ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#EC4899] to-[#EF4444]" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#9D174D] dark:text-[#F9A8D4]">ML High Risk</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-[#EC4899] to-[#EF4444] text-white shadow-[0_6px_16px_rgba(236,72,153,0.35)] flex items-center justify-center">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#DB2777] dark:text-[#F472B6]">{stats?.ml_high_risk_open ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
        <Card className="overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#F59E0B] via-[#EC4899] to-[#8B5CF6]" />
          <CardHeader><CardTitle className="font-headline text-xl">Complaints by Status</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                      {pieData.map((entry, i) => <Cell key={i} fill={STATUS_COLORS[entry.key] || '#75777E'} />)}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1F201E',
                        borderColor: '#44474D',
                        borderRadius: '8px',
                        color: '#E4E2DF',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-[#44474D] dark:text-[#C4C6CE] py-12">No data yet</p>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
