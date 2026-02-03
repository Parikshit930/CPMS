import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { categoriesApi, departmentsApi } from '../../lib/api';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select } from '../../components/ui/select';

type Category = { id: number; name: string; department: number; department_name: string; default_priority: string };

export default function AdminCategories() {
  const { addToast } = useToast();
  const [list, setList] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState<number | ''>('');
  const [priority, setPriority] = useState('medium');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    categoriesApi.list().then(({ data }) => setList(Array.isArray(data) ? data : (data.results || []))).catch(() => setList([])).finally(() => setLoading(false));
    departmentsApi.list().then(({ data }) => setDepartments(Array.isArray(data) ? data : (data.results || []))).catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!name.trim() || !departmentId) return;
    setSaving(true);
    try {
      await categoriesApi.create({ name: name.trim(), department: departmentId, default_priority: priority });
      addToast('Category created.', 'success');
      setName(''); setDepartmentId(''); setFormOpen(false);
      const { data } = await categoriesApi.list();
      setList(Array.isArray(data) ? data : (data.results || []));
    } catch {
      addToast('Failed to create.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold">Categories</h1>
        <Button onClick={() => setFormOpen(true)}>Add Category</Button>
      </div>
      {formOpen && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
          <Card>
            <CardHeader><CardTitle>New category</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-4">
              <div><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-64" /></div>
              <div><Label>Department</Label><Select value={String(departmentId)} onChange={(e) => setDepartmentId(e.target.value ? Number(e.target.value) : '')} className="mt-1 w-48"><option value="">Select</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></div>
              <div><Label>Default priority</Label><Select value={priority} onChange={(e) => setPriority(e.target.value)} className="mt-1 w-32"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></Select></div>
              <div className="flex items-end gap-2"><Button onClick={handleCreate} disabled={saving}>{saving ? 'Saving...' : 'Create'}</Button><Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button></div>
            </CardContent>
          </Card>
        </motion.div>
      )}
      <Card>
        <CardHeader><CardTitle>All categories</CardTitle></CardHeader>
        <CardContent>
          {loading ? <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div> : list.length === 0 ? <p className="text-slate-600 dark:text-slate-400 py-8">No categories yet.</p> : (
            <div className="space-y-2">
              {list.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <div><p className="font-medium">{c.name}</p><p className="text-sm text-slate-500">{c.department_name} · {c.default_priority}</p></div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
