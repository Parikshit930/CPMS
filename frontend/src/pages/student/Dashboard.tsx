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
          <Card className="border-l-4 border-l-[#0B1F3A] dark:border-l-[#B5C7EA]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#44474D] dark:text-[#C4C6CE]">Total Complaints</CardTitle>
              <div className="h-8 w-8 rounded-lg bg-[#0B1F3A]/10 dark:bg-[#B5C7EA]/15 flex items-center justify-center">
                <FileText className="h-4 w-4 text-[#0B1F3A] dark:text-[#B5C7EA]" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[#1B1C1A] dark:text-[#E4E2DF]">{stats?.total ?? 0}</p>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card className="border-l-4 border-l-[#805600] dark:border-l-[#F7BC62]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#44474D] dark:text-[#C4C6CE]">Pending</CardTitle>
              <div className="h-8 w-8 rounded-lg bg-[#FFEEDB]/80 dark:bg-[#875A00]/30 flex items-center justify-center">
                <Clock className="h-4 w-4 text-[#805600] dark:text-[#F7BC62]" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[#805600] dark:text-[#F7BC62]">{pending}</p>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card className="border-l-4 border-l-blue-600 dark:border-l-blue-400">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#44474D] dark:text-[#C4C6CE]">In Progress</CardTitle>
              <div className="h-8 w-8 rounded-lg bg-blue-100/80 dark:bg-blue-950/50 flex items-center justify-center">
                <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">{inProgress}</p>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem hoverLift>
          <Card className="border-l-4 border-l-[#146C43] dark:border-l-emerald-400">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#44474D] dark:text-[#C4C6CE]">Resolved</CardTitle>
              <div className="h-8 w-8 rounded-lg bg-[#D1F2E1]/80 dark:bg-emerald-950/50 flex items-center justify-center">
                <CheckCircle2 className="h-4 w-4 text-[#146C43] dark:text-emerald-400" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[#146C43] dark:text-emerald-400">{resolved}</p>
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card className="overflow-hidden bg-gradient-to-br from-[#F5F3F0]/80 to-white/75 dark:from-[#1F201E]/80 dark:to-[#1B1C1A]/75">
          <div className="h-1 bg-gradient-to-r from-[#0B1F3A] to-[#805600] dark:from-[#B5C7EA] dark:to-[#F7BC62]" />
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
