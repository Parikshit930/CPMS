import { motion } from 'framer-motion';
import { Bell } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';

export default function Notifications() {
  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Notifications</h1>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" /> Recent updates
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-slate-600 dark:text-slate-400">No new notifications. Status updates on your complaints will appear here.</p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
