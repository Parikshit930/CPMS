import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, PlusCircle, TrendingUp, Clock, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { StaggerGrid, StaggerItem, AnimatedNumber } from '../../components/ui/motion';
import { dashboardApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useLiveSync } from '../../hooks/useLiveSync';
import { useIstClock } from '../../hooks/useIstClock';

type Stats = {
  total: number;
  by_status: {
    pending?: number;
    in_progress?: number;
    resolved?: number;
    closed?: number;
    escalated?: number;
  };
};

export default function StudentDashboard() {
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
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0B1F3A] dark:border-[#B5C7EA] border-t-transparent" />
      </div>
    );
  }

  const statusCounts = stats?.by_status || {};
  const pending = statusCounts.pending ?? 0;
  const inProgress = statusCounts.in_progress ?? 0;
  const resolved = statusCounts.resolved ?? 0;

  const displayName = user?.full_name?.trim() || user?.email?.split('@')[0] || 'Student';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/40 dark:border-white/15 pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#5C162E] dark:text-[#DFC1B7] mb-1">
            Student Portal
          </p>
          <h1 className="font-headline text-2xl sm:text-3xl font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">
            {ist.greeting}, {displayName}
          </h1>
          <p className="text-sm text-[#6E6266] dark:text-[#C4B2B8] mt-1">
            Track your submitted campus grievances and resolution updates
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="glass-subtle px-3.5 py-2 flex items-center gap-2 text-xs">
            <Clock className="h-3.5 w-3.5 text-[#5C162E] dark:text-[#DFC1B7]" aria-hidden="true" />
            <span className="font-mono font-semibold text-[#1F1A1C] dark:text-[#F7F2F0] tabular-nums">
              {ist.time}
            </span>
            <span className="text-[#6E6266] dark:text-[#C4B2B8]">IST</span>
          </div>
          <Link to="/student/raise">
            <Button className="gap-2">
              <PlusCircle className="h-4 w-4" /> Raise Complaint
            </Button>
          </Link>
        </div>
      </div>

      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-[#5C162E] via-[#751C3A] to-[#8C2345] text-white shadow-[0_16px_34px_-10px_rgba(92,22,46,0.45)]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-white/85">Total Complaints</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-white/15 text-white flex items-center justify-center">
                <FileText className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent className="flex items-end justify-between">
              <p className="text-3xl font-bold text-white"><AnimatedNumber value={stats?.total ?? 0} /></p>
              <svg className="h-6 w-14 opacity-70" viewBox="0 0 56 22" fill="none">
                <path d="M2 18 L14 14 L26 16 L38 9 L54 4" stroke="#F2C6D2" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#6E6266] dark:text-[#C4B2B8]">Pending</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-[#E5A952]/20 text-[#A86F1B] dark:text-[#E5A952] flex items-center justify-center">
                <Clock className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent className="flex items-end justify-between">
              <p className="text-3xl font-bold text-[#1F1A1C] dark:text-[#F7F2F0]"><AnimatedNumber value={pending} /></p>
              <svg className="h-6 w-14 opacity-75" viewBox="0 0 56 22" fill="none">
                <path d="M2 15 L14 17 L26 11 L38 13 L54 7" stroke="#E5A952" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </CardContent>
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
            <CardContent className="flex items-end justify-between">
              <p className="text-3xl font-bold text-[#1F1A1C] dark:text-[#F7F2F0]"><AnimatedNumber value={inProgress} /></p>
              <svg className="h-6 w-14 opacity-75" viewBox="0 0 56 22" fill="none">
                <path d="M2 17 L14 13 L26 14 L38 8 L54 5" stroke="#6C8AE4" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#6E6266] dark:text-[#C4B2B8]">Resolved</CardTitle>
              <div className="h-9 w-9 rounded-2xl bg-[#5BA88F]/20 text-[#357D66] dark:text-[#7AC4AC] flex items-center justify-center">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent className="flex items-end justify-between">
              <p className="text-3xl font-bold text-[#1F1A1C] dark:text-[#F7F2F0]"><AnimatedNumber value={resolved} /></p>
              <svg className="h-6 w-14 opacity-75" viewBox="0 0 56 22" fill="none">
                <path d="M2 19 L14 15 L26 12 L38 9 L54 4" stroke="#5BA88F" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card className="overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-[#5C162E] via-[#8C2345] to-[#B8526B]" />
          <CardHeader>
            <CardTitle className="font-headline text-xl text-[#1B1C1A] dark:text-[#E4E2DF]">Quick Actions</CardTitle>
            <p className="text-sm text-[#44474D] dark:text-[#C4C6CE]">
              Submit a new complaint with AI auto-routing or review all your active submissions
            </p>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link to="/student/raise">
              <Button className="gap-2">
                <PlusCircle className="h-4 w-4" /> Raise New Complaint
              </Button>
            </Link>
            <Link to="/student/complaints">
              <Button variant="outline">My Complaints</Button>
            </Link>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
