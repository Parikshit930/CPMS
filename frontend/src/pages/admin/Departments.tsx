import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2,
  CheckCircle2,
  Clock,
  Edit2,
  FileText,
  GraduationCap,
  Plus,
  Power,
  Search,
  Shield,
  Users,
} from 'lucide-react';
import { departmentsApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { cn } from '../../lib/utils';

type Dept = {
  id: number;
  name: string;
  SLA_days: number;
  active: boolean;
  users_count?: number;
  students_count?: number;
  staff_count?: number;
  complaints_count?: number;
  open_complaints_count?: number;
};

const PRESET_DEPTS = [
  { name: 'SOET - Computer Science', sla: 5 },
  { name: 'AI & Machine Learning', sla: 5 },
  { name: 'Library & Study Facilities', sla: 3 },
  { name: 'Hostel & Mess Services', sla: 2 },
  { name: 'IT & Network Support', sla: 2 },
  { name: 'Transport & Campus Security', sla: 1 },
];

export default function AdminDepartments() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [list, setList] = useState<Dept[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [slaDays, setSlaDays] = useState(5);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const isSuperAdmin = user?.role === 'super_admin';

  const loadDepts = useCallback(() => {
    setLoading(true);
    departmentsApi
      .list({ include_inactive: '1' })
      .then((res) => setList(Array.isArray(res.data) ? res.data : res.data.results || []))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadDepts();
  }, [loadDepts]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setSlaDays(5);
    setFormOpen(true);
  };

  const openEdit = (d: Dept) => {
    setEditingId(d.id);
    setName(d.name);
    setSlaDays(d.SLA_days);
    setFormOpen(true);
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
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

  const filtered = useMemo(() => {
    return list.filter((d) => {
      if (statusFilter === 'active' && !d.active) return false;
      if (statusFilter === 'inactive' && d.active) return false;
      if (query.trim() && !d.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
      return true;
    });
  }, [list, statusFilter, query]);

  const activeCount = list.filter((d) => d.active).length;
  const totalStaff = list.reduce((s, d) => s + (d.staff_count ?? 0), 0);
  const totalOpenComplaints = list.reduce((s, d) => s + (d.open_complaints_count ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <Building2 className="h-7 w-7 text-[#5C162E] dark:text-[#F2C6D2]" />
            Campus Departments & SLA
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Manage academic & operational departments, resolution SLA targets, and live workload.
          </p>
        </div>
        {isSuperAdmin && (
          <Button onClick={openCreate} className="gap-1.5 self-start">
            <Plus className="h-4 w-4" /> Add Department
          </Button>
        )}
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="glass-box">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Total Departments</p>
              <p className="text-2xl font-bold mt-0.5">{list.length}</p>
            </div>
            <Building2 className="h-7 w-7 text-[#5C162E] dark:text-[#F2C6D2] opacity-80" />
          </CardContent>
        </Card>
        <Card className="glass-box">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Active</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{activeCount}</p>
            </div>
            <CheckCircle2 className="h-7 w-7 text-emerald-500 opacity-80" />
          </CardContent>
        </Card>
        <Card className="glass-box">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Assigned Staff</p>
              <p className="text-2xl font-bold mt-0.5">{totalStaff}</p>
            </div>
            <Shield className="h-7 w-7 text-indigo-500 opacity-80" />
          </CardContent>
        </Card>
        <Card className="glass-box">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Open Issues</p>
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-0.5">{totalOpenComplaints}</p>
            </div>
            <FileText className="h-7 w-7 text-amber-500 opacity-80" />
          </CardContent>
        </Card>
      </div>

      {/* Create / Edit Form */}
      {formOpen && isSuperAdmin && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="glass-box">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {editingId ? 'Edit Department' : 'Create New Department'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!editingId && (
                <div>
                  <p className="text-xs text-slate-500 mb-2">Quick-fill common departments:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_DEPTS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          setName(p.name);
                          setSlaDays(p.sla);
                        }}
                        className="text-xs px-2.5 py-1 rounded-xl glass-subtle hover:bg-white/80 dark:hover:bg-white/15 font-medium"
                      >
                        + {p.name} ({p.sla}d)
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <form onSubmit={handleSave} className="flex flex-wrap items-end gap-4">
                <div className="flex-1 min-w-[220px]">
                  <Label>Department Name</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. SOET - Computer Science"
                    className="mt-1"
                    required
                  />
                </div>
                <div className="w-32">
                  <Label>SLA Target (days)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={60}
                    value={slaDays}
                    onChange={(e) => setSlaDays(Number(e.target.value) || 1)}
                    className="mt-1"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : editingId ? 'Update' : 'Create'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Search & Status Filter */}
      <Card className="glass-box">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search departments..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex rounded-2xl glass-subtle p-1 self-start">
            {(['all', 'active', 'inactive'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  'px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all',
                  statusFilter === st ? 'bg-primary text-white shadow' : 'text-slate-700 dark:text-slate-300'
                )}
              >
                {st}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Department Cards Grid */}
      {loading ? (
        <Card className="glass-box">
          <CardContent className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="glass-box">
          <CardContent className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
            No matching departments found.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => (
            <Card key={d.id} className={cn('glass-box-hover flex flex-col justify-between', !d.active && 'opacity-75')}>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-heading font-bold text-base truncate">{d.name}</h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <Clock className="h-3.5 w-3.5 text-[#5C162E] dark:text-[#F2C6D2]" />
                      SLA Target: <strong>{d.SLA_days} days</strong>
                    </p>
                  </div>
                  <span
                    className={cn(
                      'text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0',
                      d.active
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
                    )}
                  >
                    {d.active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {/* Live Metrics */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-white/50 dark:bg-white/5 p-2">
                    <p className="text-xs text-slate-500 flex items-center justify-center gap-1">
                      <GraduationCap className="h-3 w-3" /> Students
                    </p>
                    <p className="font-bold text-sm mt-0.5">{d.students_count ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-white/50 dark:bg-white/5 p-2">
                    <p className="text-xs text-slate-500 flex items-center justify-center gap-1">
                      <Users className="h-3 w-3" /> Staff
                    </p>
                    <p className="font-bold text-sm mt-0.5">{d.staff_count ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-white/50 dark:bg-white/5 p-2">
                    <p className="text-xs text-slate-500 flex items-center justify-center gap-1">
                      <FileText className="h-3 w-3" /> Open
                    </p>
                    <p className="font-bold text-sm text-amber-600 dark:text-amber-400 mt-0.5">
                      {d.open_complaints_count ?? 0}/{d.complaints_count ?? 0}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/30">
                  <div className="flex gap-1.5">
                    <Link to="/admin/complaints">
                      <Button variant="ghost" size="sm" className="h-8 text-xs px-2.5">
                        Complaints
                      </Button>
                    </Link>
                    {isSuperAdmin && (
                      <Link to="/admin/users">
                        <Button variant="ghost" size="sm" className="h-8 text-xs px-2.5">
                          Staff
                        </Button>
                      </Link>
                    )}
                  </div>
                  {isSuperAdmin && (
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => openEdit(d)} className="h-8 px-2.5 gap-1 text-xs">
                        <Edit2 className="h-3 w-3" /> Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleActive(d)}
                        className="h-8 px-2.5 gap-1 text-xs"
                      >
                        <Power className="h-3 w-3" /> {d.active ? 'Disable' : 'Enable'}
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
