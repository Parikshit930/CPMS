import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Edit2, Trash2 } from 'lucide-react';
import { categoriesApi, departmentsApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select } from '../../components/ui/select';

type Category = { id: number; name: string; department: number; department_name: string; default_priority: string };

export default function AdminCategories() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [list, setList] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState<number | ''>('');
  const [priority, setPriority] = useState('medium');
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = user?.role === 'super_admin';

  const loadCats = () => {
    categoriesApi.list().then(({ data }) => setList(Array.isArray(data) ? data : (data.results || []))).catch(() => setList([])).finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCats();
    departmentsApi.list().then(({ data }) => setDepartments(Array.isArray(data) ? data : (data.results || []))).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setDepartmentId('');
    setPriority('medium');
    setFormOpen(true);
  };

  const openEdit = (c: Category) => {
    setEditingId(c.id);
    setName(c.name);
    setDepartmentId(c.department);
    setPriority(c.default_priority);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !departmentId) return;
    setSaving(true);
    try {
      if (editingId) {
        await categoriesApi.update(editingId, { name: name.trim(), department: departmentId, default_priority: priority });
        addToast('Category updated.', 'success');
      } else {
        await categoriesApi.create({ name: name.trim(), department: departmentId, default_priority: priority });
        addToast('Category created.', 'success');
      }
      setFormOpen(false);
      loadCats();
    } catch {
      addToast('Failed to save category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (c: Category) => {
    try {
      await categoriesApi.update(c.id, { active: false });
      addToast('Category archived.', 'success');
      loadCats();
    } catch {
      addToast('Cannot archive category.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold">Categories</h1>
        {isSuperAdmin && <Button onClick={openCreate}>Add Category</Button>}
      </div>
      {formOpen && isSuperAdmin && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
          <Card>
            <CardHeader><CardTitle>{editingId ? 'Edit category' : 'New category'}</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-4">
              <div><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-64" /></div>
              <div><Label>Department</Label><Select value={String(departmentId)} onChange={(e) => setDepartmentId(e.target.value ? Number(e.target.value) : '')} className="mt-1 w-48"><option value="">Select</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></div>
              <div><Label>Default priority</Label><Select value={priority} onChange={(e) => setPriority(e.target.value)} className="mt-1 w-32"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></Select></div>
              <div className="flex items-end gap-2"><Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : editingId ? 'Update' : 'Create'}</Button><Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button></div>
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
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <div><p className="font-medium">{c.name}</p><p className="text-sm text-slate-500">{c.department_name} · {c.default_priority}</p></div>
                  {isSuperAdmin && (
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(c)} className="gap-1">
                        <Edit2 className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleDeactivate(c)} className="gap-1">
                        <Trash2 className="h-3.5 w-3.5" /> Archive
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
