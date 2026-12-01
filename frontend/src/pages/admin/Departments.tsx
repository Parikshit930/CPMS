import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Trash2, Edit2 } from 'lucide-react';
import { departmentsApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

type Dept = { id: number; name: string; SLA_days: number; active: boolean };

export default function AdminDepartments() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [list, setList] = useState<Dept[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [slaDays, setSlaDays] = useState(7);
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = user?.role === 'super_admin';

  const loadDepts = () => {
    departmentsApi.list({ include_inactive: '1' })
      .then((res) => setList(Array.isArray(res.data) ? res.data : (res.data.results || [])))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDepts();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setSlaDays(7);
    setFormOpen(true);
  };

  const openEdit = (d: Dept) => {
    setEditingId(d.id);
    setName(d.name);
    setSlaDays(d.SLA_days);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await departmentsApi.update(editingId, { name: name.trim(), SLA_days: slaDays });
        addToast('Department updated.', 'success');
      } else {
        await departmentsApi.create({ name: name.trim(), SLA_days: slaDays });
        addToast('Department created.', 'success');
      }
      setFormOpen(false);
      loadDepts();
    } catch {
      addToast('Failed to save department.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (d: Dept) => {
    try {
      await departmentsApi.update(d.id, { active: !d.active });
      addToast(`Department ${d.active ? 'deactivated' : 'activated'}.`, 'success');
      loadDepts();
    } catch {
      addToast('Action failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold">Departments</h1>
        {isSuperAdmin && <Button onClick={openCreate}>Add Department</Button>}
      </div>
      {formOpen && isSuperAdmin && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
          <Card>
            <CardHeader><CardTitle>{editingId ? 'Edit department' : 'New department'}</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-4">
              <div><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-64" /></div>
              <div><Label>SLA (days)</Label><Input type="number" min={1} value={slaDays} onChange={(e) => setSlaDays(Number(e.target.value))} className="mt-1 w-24" /></div>
              <div className="flex items-end gap-2">
                <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : editingId ? 'Update' : 'Create'}</Button>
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
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <div>
                    <p className="font-medium flex items-center gap-2">
                      {d.name}
                      {!d.active && <span className="rounded-full bg-slate-200 dark:bg-slate-700 px-2 py-0.5 text-xs text-slate-600 dark:text-slate-300">Inactive</span>}
                    </p>
                    <p className="text-sm text-slate-500">SLA: {d.SLA_days} days</p>
                  </div>
                  {isSuperAdmin && (
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(d)} className="gap-1">
                        <Edit2 className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleToggleActive(d)} className="gap-1">
                        <Trash2 className="h-3.5 w-3.5" /> {d.active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
