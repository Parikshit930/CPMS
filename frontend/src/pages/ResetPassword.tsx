import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { authApi } from '../lib/api';
import { useToast } from '../components/Toast';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';

const schema = z.object({
  new_password: z.string().min(8, 'At least 8 characters'),
  confirm: z.string(),
}).refine((d) => d.new_password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] });
type FormData = z.infer<typeof schema>;

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    if (!uid || !token) {
      addToast('Invalid or expired reset link.', 'error');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ uid, token, new_password: data.new_password });
      addToast('Password has been reset. You can login now.', 'success');
      setDone(true);
    } catch {
      addToast('Invalid or expired link. Request a new reset link.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-900 px-4">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-2xl">Reset Password</CardTitle>
            <p className="text-sm text-slate-600 dark:text-slate-400">Enter your new password</p>
          </CardHeader>
          <CardContent>
            {!uid || !token ? (
              <p className="text-sm text-destructive">Missing reset link parameters. Use the link from your email.</p>
            ) : done ? (
              <Link to="/login"><Button className="w-full">Go to Login</Button></Link>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="new_password">New Password</Label>
                  <Input id="new_password" type="password" {...register('new_password')} className="mt-1" />
                  {errors.new_password && <p className="text-sm text-destructive mt-1">{errors.new_password.message}</p>}
                </div>
                <div>
                  <Label htmlFor="confirm">Confirm Password</Label>
                  <Input id="confirm" type="password" {...register('confirm')} className="mt-1" />
                  {errors.confirm && <p className="text-sm text-destructive mt-1">{errors.confirm.message}</p>}
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Resetting...' : 'Reset Password'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
