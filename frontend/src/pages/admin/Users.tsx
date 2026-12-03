import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Trash2 } from 'lucide-react';
import { usersApi, departmentsApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select } from '../../components/ui/select';

type UserRow = {
  id: number;
  email: string;
  full_name: string;
  role: string;
  department?: number | null;
  department_name?: string;
  is_active: boolean;
};

export default function AdminUsers() {
  const { user: authUser } = useAuth();
  const { addToast } = useToast();
  const [list, setList] = useState<UserRow[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [departmentId, setDepartmentId] = useState<number | ''>('');
  const [adminRole, setAdminRole] = useState<'dept_admin' | 'super_admin'>('dept_admin');
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = authUser?.role === 'super_admin';

  const loadUsers = useCallback((showLoading = false) => {
    if (showLoading) setLoading(true);
    const params: Record<string, string> = {};
    if (roleFilter) params.role = roleFilter;
    usersApi.list(params)
      .then(({ data }) => setList(Array.isArray(data) ? data : (data.results || [])))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    departmentsApi.list().then(({ data }) => setDepartments(Array.isArray(data) ? data : (data.results || []))).catch(() => {});
  }, []);

  const handleToggleActive = async (u: UserRow) => {
    try {
      await usersApi.update(u.id, { is_active: !u.is_active });
      addToast(`User ${u.is_active ? 'deactivated' : 'activated'}.`, 'success');
      loadUsers();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Update failed.';
      addToast(String(msg), 'error');
    }
  };

  const handleDeleteUser = async (u: UserRow) => {
    if (!window.confirm(`Permanently delete ${u.full_name} (${u.email})? This cannot be undone.`)) {
      return;
    }
    try {
      await usersApi.remove(u.id);
      addToast('User account permanently deleted.', 'success');
      loadUsers();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Delete failed.';
      addToast(String(msg), 'error');
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !fullName.trim() || !password || !passwordConfirm) {
      addToast('Fill all required fields.', 'error');
      return;
    }
    if (password.length < 8) {
      addToast('Password must be at least 8 characters.', 'error');
      return;
    }
    if (password !== passwordConfirm) {
      addToast('Passwords do not match.', 'error');
      return;
    }
    if (adminRole === 'dept_admin' && !departmentId) {
      addToast('Department is required for Dept Admin.', 'error');
      return;
    }
    setSaving(true);
    try {
      await usersApi.createAdmin({
        email: email.trim(),
        full_name: fullName.trim(),
        password,
        password_confirm: passwordConfirm,
        department: departmentId || undefined,
        role: adminRole,
      });
      addToast('Admin created successfully.', 'success');
      setFormOpen(false);
      setEmail('');
      setFullName('');
      setPassword('');
      setPasswordConfirm('');
      setDepartmentId('');
      setAdminRole('dept_admin');
      loadUsers(true);
    } catch (err: unknown) {
      const e2 = err as { response?: { data?: Record<string, unknown> } };
      const data = e2?.response?.data;
      let msg = 'Failed to create admin';
      if (data) {
        const firstErr = Object.values(data).flat()[0];
        if (firstErr) msg = String(firstErr);
      }
      addToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold">Users</h1>
        {isSuperAdmin && (
          <Button onClick={() => setFormOpen(true)}>Create Admin</Button>
        )}
      </div>

      {formOpen && isSuperAdmin && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
          <Card>
            <CardHeader><CardTitle>Create new admin</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleCreateAdmin} className="flex flex-wrap gap-4">
                <div>
                  <Label>Email</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-64" required />
                </div>
                <div>
                  <Label>Full Name</Label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-64" required />
                </div>
                <div>
                  <Label>Password</Label>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-48" required minLength={8} />
                </div>
                <div>
                  <Label>Confirm Password</Label>
                  <Input type="password" value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} className="mt-1 w-48" required />
                </div>
                <div>
                  <Label>Role</Label>
                  <Select value={adminRole} onChange={(e) => setAdminRole(e.target.value as 'dept_admin' | 'super_admin')} className="mt-1 w-40">
                    <option value="dept_admin">Dept Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </Select>
                </div>
                {adminRole === 'dept_admin' && (
                  <div>
                    <Label>Department</Label>
                    <Select value={String(departmentId)} onChange={(e) => setDepartmentId(e.target.value ? Number(e.target.value) : '')} className="mt-1 w-48">
                      <option value="">Select</option>
                      {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </Select>
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={saving}>{saving ? 'Creating...' : 'Create'}</Button>
                  <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All users</CardTitle>
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-40 mt-2">
            <option value="">All roles</option>
            <option value="student">Student</option>
            <option value="dept_admin">Dept Admin</option>
            <option value="super_admin">Super Admin</option>
          </Select>
        </CardHeader>
        <CardContent>
          {loading ? <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div> : list.length === 0 ? <p className="text-slate-600 dark:text-slate-400 py-8">No users found.</p> : (
            <div className="space-y-2">
              {list.map((u) => (
                <motion.div key={u.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <div className="min-w-0">
                    <p className="font-medium flex items-center gap-2">
                      {u.full_name}
                      {!u.is_active && <span className="rounded-full bg-rose-100 dark:bg-rose-900/40 px-2 py-0.5 text-xs text-rose-600">Inactive</span>}
                    </p>
                    <p className="text-sm text-slate-500 truncate">
                      {u.email}{u.department_name ? ` · ${u.department_name}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary uppercase">
                      {u.role.replace('_', ' ')}
                    </span>
                    {isSuperAdmin && u.id !== authUser?.id && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => handleToggleActive(u)}>
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => handleDeleteUser(u)} className="gap-1">
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </Button>
                      </>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
