import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, PlusCircle, TrendingUp, Clock, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { StaggerGrid, StaggerItem } from '../../components/ui/motion';
import { dashboardApi } from '../../lib/api';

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
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi.stats()
      .then(({ data }) => setStats(data))
      .catch(() => setStats({ total: 0, by_status: {} }))
      .finally(() => setLoading(false));
  }, []);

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

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C4C6CE]/60 dark:border-[#44474D] pb-5">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">
            Student Dashboard
          </h1>
          <p className="text-sm text-[#44474D] dark:text-[#C4C6CE] mt-1">
            Track your submitted campus grievances and resolution updates
          </p>
        </div>
        <Link to="/student/raise">
          <Button className="gap-2">
            <PlusCircle className="h-4 w-4" /> Raise Complaint
          </Button>
        </Link>
      </div>

      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#4C1D95]/80 dark:text-[#C4B5FD]">Total Complaints</CardTitle>
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-[0_6px_16px_rgba(99,102,241,0.35)] flex items-center justify-center">
                <FileText className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[#4F46E5] dark:text-[#A78BFA]">{stats?.total ?? 0}</p>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#F59E0B] to-[#EC4899]" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#92400E] dark:text-[#FCD34D]">Pending</CardTitle>
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#EC4899] text-white shadow-[0_6px_16px_rgba(245,158,11,0.35)] flex items-center justify-center">
                <Clock className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[#D97706] dark:text-[#FBBF24]">{pending}</p>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#06B6D4] to-[#3B82F6]" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#155E75] dark:text-[#67E8F9]">In Progress</CardTitle>
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#06B6D4] to-[#3B82F6] text-white shadow-[0_6px_16px_rgba(6,182,212,0.35)] flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[#0891B2] dark:text-[#22D3EE]">{inProgress}</p>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#10B981] to-[#14B8A6]" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">Resolved</CardTitle>
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#10B981] to-[#14B8A6] text-white shadow-[0_6px_16px_rgba(16,185,129,0.35)] flex items-center justify-center">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[#059669] dark:text-[#34D399]">{resolved}</p>
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card className="overflow-hidden bg-gradient-to-br from-[#F5F3FF]/80 via-white/75 to-[#ECFEFF]/80 dark:from-[#1E1933]/80 dark:to-[#161229]/75">
          <div className="h-1.5 bg-gradient-to-r from-[#06B6D4] via-[#8B5CF6] to-[#EC4899]" />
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
