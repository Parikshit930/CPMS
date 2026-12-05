import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bell, ArrowRight } from 'lucide-react';
import { notificationsApi } from '../../lib/api';
import { useLiveSync } from '../../hooks/useLiveSync';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';

type NotificationItem = {
  id: number;
  complaint_pk: number;
  complaint_id: string;
  complaint_title: string;
  complaint_status: string;
  action: string;
  note: string;
  actor_name: string;
  timestamp: string;
};

export default function Notifications() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback((silent = false) => {
    notificationsApi
      .list()
      .then(({ data }) => setItems(data?.results || []))
      .catch(() => {
        if (!silent) setItems([]);
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchNotifications(false);
  }, [fetchNotifications]);

  useLiveSync(() => fetchNotifications(true));

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Notifications</h1>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-emerald-600" /> Recent Complaint Updates
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-slate-600 dark:text-slate-400">
                No updates yet. Status changes and department notes on your complaints will appear here.
              </p>
            ) : (
              <div className="space-y-3">
                {items.map((n, i) => (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    whileHover={{ y: -2 }}
                  >
                    <Link
                      to={`/student/complaints/${n.complaint_pk}`}
                      className="glass-subtle flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-white/85 dark:hover:bg-[#262724]/85 transition-all"
                    >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm text-slate-900 dark:text-white">
                        {n.complaint_id} — {n.action}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{n.complaint_title}</p>
                      {n.note && <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{n.note}</p>}
                      <p className="text-xs text-slate-400 mt-1">
                        By {n.actor_name} · {new Date(n.timestamp).toLocaleString()}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </Link>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
