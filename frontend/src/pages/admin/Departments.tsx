import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { departmentsApi } from '../../lib/api';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

type Dept = { id: number; name: string; SLA_days: number; active: boolean };

export default function AdminDepartments() {
  const { addToast } = useToast();
  const [list, setList] = useState<Dept[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [slaDays, setSlaDays] = useState(7);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    departmentsApi.list()
      .then((res) => setList(Array.isArray(res.data) ? res.data : (res.data.results || [])))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, []);

  const handleCreate = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await departmentsApi.create({ name: name.trim(), SLA_days: slaDays });
      addToast('Department created.', 'success');
      setName('');
      setSlaDays(7);
      setFormOpen(false);
      const res = await departmentsApi.list();
      setList(Array.isArray(res.data) ? res.data : (res.data.results || []));
    } catch {
      addToast('Failed to create.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold">Departments</h1>
        <Button onClick={() => setFormOpen(true)}>Add Department</Button>
      </div>
      {formOpen && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
          <Card>
            <CardHeader><CardTitle>New department</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-4">
              <div><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-64" /></div>
              <div><Label>SLA (days)</Label><Input type="number" value={slaDays} onChange={(e) => setSlaDays(Number(e.target.value))} className="mt-1 w-24" /></div>
              <div className="flex items-end gap-2">
                <Button onClick={handleCreate} disabled={saving}>{saving ? 'Saving...' : 'Create'}</Button>
                <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
      <Card>
        <CardHeader><CardTitle>All departments</CardTitle></CardHeader>
        <CardContent>
          {loading ? <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div> : list.length === 0 ? <p className="text-slate-600 dark:text-slate-400 py-8">No departments yet.</p> : (
            <div className="space-y-2">
              {list.map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <div><p className="font-medium">{d.name}</p><p className="text-sm text-slate-500">SLA: {d.SLA_days} days</p></div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
