import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { authApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

const schema = z.object({
  full_name: z.string().min(2),
  student_id: z.string().optional(),
  course: z.string().optional(),
  year: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function StudentProfile() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    values: user ? {
      full_name: user.full_name,
      student_id: user.student_id ?? '',
      course: user.course ?? '',
      year: user.year ?? '',
    } : undefined,
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      await authApi.updateMe(data);
      await refreshUser();
      addToast('Profile updated.', 'success');
    } catch {
      addToast('Update failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Profile</h1>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card>
          <CardHeader>
            <CardTitle>Your details</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">Email: {user.email}</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md">
              <div>
                <Label>Full Name</Label>
                <Input {...register('full_name')} className="mt-1" />
                {errors.full_name && <p className="text-sm text-destructive mt-1">{errors.full_name.message}</p>}
              </div>
              <div>
                <Label>Student ID (optional)</Label>
                <Input {...register('student_id')} className="mt-1" />
              </div>
              <div>
                <Label>Course (optional)</Label>
                <Input {...register('course')} className="mt-1" />
              </div>
              <div>
                <Label>Year (optional)</Label>
                <Input {...register('year')} className="mt-1" />
              </div>
              <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Save'}</Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
