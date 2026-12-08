import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, TrendingUp, AlertCircle, CheckCircle, Brain, AlertTriangle, Clock, CalendarCheck2, DoorOpen, BookOpen, HelpCircle, PackageSearch, ArrowRightLeft, QrCode, Users, Settings } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { StaggerGrid, StaggerItem, AnimatedNumber } from '../../components/ui/motion';
import { dashboardApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLiveSync } from '../../hooks/useLiveSync';
import { useIstClock } from '../../hooks/useIstClock';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';

type Stats = { total: number; by_status: Record<string, number>; ml_high_risk_open?: number };
const STATUS_COLORS: Record<string, string> = {
  pending: '#E5A952',
  in_progress: '#6C8AE4',
  resolved: '#5BA88F',
  closed: '#6E6266',
  escalated: '#8C2345',
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const ist = useIstClock();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const refreshStats = useCallback((silent = false) => {
    dashboardApi.stats()
      .then(({ data }) => setStats(data))
      .catch(() => {
        if (!silent) setStats({ total: 0, by_status: {} });
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, []);

  useEffect(() => {
    refreshStats(false);
  }, [refreshStats]);

  useLiveSync(() => refreshStats(true));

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

  const displayName = user?.full_name?.trim() || user?.email?.split('@')[0] || 'Coordinator';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/40 dark:border-white/15 pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#5C162E] dark:text-[#DFC1B7] mb-1">
            Department Portal
          </p>
          <h1 className="font-headline text-2xl sm:text-3xl font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">
            {ist.greeting}, {displayName}
          </h1>
          <p className="text-sm text-[#6E6266] dark:text-[#C4B2B8] mt-1">
            Overview of complaints, SLA status &amp; ML risk alerts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="glass-subtle px-3.5 py-2 flex items-center gap-2 text-xs">
            <Clock className="h-3.5 w-3.5 text-[#5C162E] dark:text-[#DFC1B7]" aria-hidden="true" />
            <span className="font-mono font-semibold text-[#1F1A1C] dark:text-[#F7F2F0] tabular-nums">
              {ist.time}
            </span>
            <span className="text-[#6E6266] dark:text-[#C4B2B8]">IST</span>
          </div>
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

      {/* Role-Defined Glass UI Command Hub — 2 columns on mobile, 4 on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {[
          { to: '/admin/attendance', title: 'Attendance & TT CSV', sub: 'Upload & mark student records', icon: CalendarCheck2, grad: 'from-emerald-500 to-teal-600' },
          { to: '/admin/rooms', title: 'University Room CSV', sub: 'Manage classrooms & open labs', icon: DoorOpen, grad: 'from-cyan-500 to-blue-600' },
          { to: '/admin/doubts', title: 'Cabins & Doubt Board', sub: 'Toggle cabin status & CSV', icon: HelpCircle, grad: 'from-amber-500 to-orange-600' },
          { to: '/admin/study-hub', title: 'PYQs & Notes Verify', sub: 'Publish & verify study sets', icon: BookOpen, grad: 'from-violet-500 to-purple-600' },
          { to: '/admin/lost-found', title: 'Lost & Found', sub: 'Verify campus item handovers', icon: PackageSearch, grad: 'from-pink-500 to-rose-600' },
          { to: '/admin/movements', title: 'Movement Passes', sub: 'Approve & verify hall passes', icon: ArrowRightLeft, grad: 'from-indigo-500 to-blue-600' },
          { to: '/admin/complaints', title: 'Campus Complaints', sub: `${stats?.by_status?.pending ?? 0} pending review`, icon: FileText, grad: 'from-[#5C162E] to-[#8C2345]' },
          ...(user?.role === 'super_admin'
            ? [
                { to: '/admin/users', title: 'Users & Roles', sub: 'Manage students & staff', icon: Users, grad: 'from-slate-700 to-slate-900' },
                { to: '/admin/settings', title: 'System Settings', sub: 'Departments & SLA config', icon: Settings, grad: 'from-zinc-700 to-zinc-900' },
              ]
            : [{ to: '/admin/profile', title: 'Profile & Share QR', sub: 'Avatar, APK QR & alerts', icon: QrCode, grad: 'from-slate-700 to-slate-900' }]),
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} className="group glass-box-hover p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3.5">
              <div className={`h-9 w-9 sm:h-11 sm:w-11 rounded-xl sm:rounded-2xl bg-gradient-to-br ${item.grad} text-white flex items-center justify-center shadow-md shrink-0 group-hover:scale-105 transition-transform`}>
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-heading font-bold text-xs sm:text-sm leading-snug line-clamp-2">{item.title}</p>
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">{item.sub}</p>
              </div>
            </Link>
          );
        })}
      </div>

      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-[#5C162E] via-[#751C3A] to-[#8C2345] text-white shadow-[0_16px_34px_-10px_rgba(92,22,46,0.45)]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-white/85">Total</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-white/15 text-white flex items-center justify-center">
                <FileText className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-white"><AnimatedNumber value={stats?.total ?? 0} /></p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#6E6266] dark:text-[#C4B2B8]">Pending</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-[#E5A952]/20 text-[#A86F1B] dark:text-[#E5A952] flex items-center justify-center">
                <AlertCircle className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#1F1A1C] dark:text-[#F7F2F0]"><AnimatedNumber value={byStatus.pending ?? 0} /></p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#6E6266] dark:text-[#C4B2B8]">In Progress</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-[#6C8AE4]/20 text-[#4969C7] dark:text-[#8CA6F0] flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#1F1A1C] dark:text-[#F7F2F0]"><AnimatedNumber value={byStatus.in_progress ?? 0} /></p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#6E6266] dark:text-[#C4B2B8]">Resolved</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-[#5BA88F]/20 text-[#357D66] dark:text-[#7AC4AC] flex items-center justify-center">
                <CheckCircle className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#1F1A1C] dark:text-[#F7F2F0]"><AnimatedNumber value={byStatus.resolved ?? 0} /></p></CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#6E6266] dark:text-[#C4B2B8]">ML High Risk</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-[#E06C75]/20 text-[#B83B46] dark:text-[#E06C75] flex items-center justify-center">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent><p className="text-2xl font-bold text-[#8C2345] dark:text-[#F2C6D2]"><AnimatedNumber value={stats?.ml_high_risk_open ?? 0} /></p></CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
        <Card className="overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-[#5C162E] via-[#8C2345] to-[#B8526B]" />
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
