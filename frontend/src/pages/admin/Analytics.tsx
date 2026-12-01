import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Star, Clock } from 'lucide-react';
import { dashboardApi } from '../../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';

type AnalyticsType = {
  created_per_day: { day: string; count: number }[];
  by_department: { assigned_department__name: string | null; count: number }[];
  by_category: { category__name: string; count: number }[];
  by_priority?: { priority: string; count: number }[];
  avg_rating?: number | null;
  avg_resolution_hours?: number | null;
};

export default function AdminAnalytics() {
  const [data, setData] = useState<AnalyticsType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi.analytics()
      .then(({ data: res }) => setData(res))
      .catch(() => setData({ created_per_day: [], by_department: [], by_category: [] }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex justify-center p-12"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  }

  const dayData = (data?.created_per_day || []).map((d) => ({
    ...d,
    day: d.day ? new Date(d.day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '',
  }));
  const deptData = (data?.by_department || []).map((d) => ({ name: d.assigned_department__name || 'Unassigned', count: d.count }));
  const catData = data?.by_category || [];

  return (
    <div className="space-y-8">
      <h1 className="font-heading text-2xl font-bold">Analytics</h1>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Average Feedback Rating</CardTitle>
            <Star className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{data?.avg_rating != null ? `${data.avg_rating} / 5.0` : 'No ratings yet'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Avg. Actual Resolution Time</CardTitle>
            <Clock className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{data?.avg_resolution_hours != null ? `${data.avg_resolution_hours} hrs` : 'Pending resolutions'}</p>
          </CardContent>
        </Card>
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Complaints created (last 30 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {dayData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dayData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="day" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Line type="monotone" dataKey="count" stroke="#059669" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-slate-500 py-12">No data yet</p>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>By department</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {deptData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptData} layout="vertical" margin={{ left: 20, right: 16 }}>
                    <XAxis type="number" allowDecimals={false} fontSize={12} />
                    <YAxis type="category" dataKey="name" width={110} fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#059669" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-slate-500 py-12">No data yet</p>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>
      <Card>
        <CardHeader>
          <CardTitle>By category (top 10)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            {catData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={catData}>
                  <XAxis dataKey="category__name" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-slate-500 py-12">No data yet</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
