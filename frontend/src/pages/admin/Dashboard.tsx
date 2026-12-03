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
          <Card className="border-l-4 border-l-[#0B1F3A] dark:border-l-[#B5C7EA]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#44474D] dark:text-[#C4C6CE]">Total</CardTitle>
              <FileText className="h-4 w-4 text-[#0B1F3A] dark:text-[#B5C7EA]" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#1B1C1A] dark:text-[#E4E2DF]">{stats?.total ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="border-l-4 border-l-[#805600] dark:border-l-[#F7BC62]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#44474D] dark:text-[#C4C6CE]">Pending</CardTitle>
              <AlertCircle className="h-4 w-4 text-[#805600] dark:text-[#F7BC62]" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#805600] dark:text-[#F7BC62]">{byStatus.pending ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="border-l-4 border-l-blue-600 dark:border-l-blue-400">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#44474D] dark:text-[#C4C6CE]">In Progress</CardTitle>
              <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{byStatus.in_progress ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="border-l-4 border-l-[#146C43] dark:border-l-emerald-400">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#44474D] dark:text-[#C4C6CE]">Resolved</CardTitle>
              <CheckCircle className="h-4 w-4 text-[#146C43] dark:text-emerald-400" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#146C43] dark:text-emerald-400">{byStatus.resolved ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="border-l-4 border-l-[#BA1A1A] dark:border-l-[#FFB4AB]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#44474D] dark:text-[#C4C6CE]">ML High Risk</CardTitle>
              <AlertTriangle className="h-4 w-4 text-[#BA1A1A] dark:text-[#FFB4AB]" />
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#BA1A1A] dark:text-[#FFB4AB]">{stats?.ml_high_risk_open ?? 0}</p></CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
        <Card className="overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-[#805600] to-[#0B1F3A] dark:from-[#F7BC62] dark:to-[#B5C7EA]" />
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
