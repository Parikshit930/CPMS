import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';

export default function AdminSettings() {
  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Settings</h1>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card>
          <CardHeader>
            <CardTitle>System settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-slate-600 dark:text-slate-400">Manage departments and categories from their respective pages.</p>
            <p className="text-sm text-slate-500">To require a registration code for new department staff, set <code className="bg-slate-100 dark:bg-slate-800 px-1 rounded">ADMIN_REGISTRATION_CODE</code> in your environment.</p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
