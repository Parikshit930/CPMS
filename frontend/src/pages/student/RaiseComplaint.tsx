import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { complaintsApi, categoriesApi } from '../../lib/api';
import { useToast } from '../../components/Toast';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import { Select } from '../../components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';

const schema = z.object({
  category: z.number(),
  sub_category: z.string().optional(),
  title: z.string().min(5, 'Title at least 5 characters'),
  description: z.string().min(10, 'Description at least 10 characters'),
  priority: z.enum(['critical', 'high', 'medium', 'low']),
  is_anonymous: z.boolean().optional(),
});

type FormData = z.infer<typeof schema>;

const priorities = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

export default function RaiseComplaint() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [categories, setCategories] = useState<{ id: number; name: string; department_name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);

  useEffect(() => {
    categoriesApi.list().then(({ data }) => setCategories(Array.isArray(data) ? data : (data.results || []))).catch(() => {});
  }, []);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { priority: 'medium', is_anonymous: false },
  });

  const onSubmit = async (data: FormData) => {
    if (Number.isNaN(data.category) || data.category <= 0) {
      addToast('Please select a category.', 'error');
      return;
    }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        category: data.category,
        title: data.title,
        description: data.description,
        priority: data.priority,
        is_anonymous: Boolean(data.is_anonymous),
      };
      if (data.sub_category?.trim()) payload.sub_category = data.sub_category.trim();
      const { data: res } = await complaintsApi.create(payload);
      addToast('Complaint submitted successfully.', 'success');
      const complaintId = (res as { id?: number }).id;
      if (complaintId != null) {
        navigate(`/student/complaints/${complaintId}`);
      } else {
        navigate('/student/complaints');
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: Record<string, unknown> }; message?: string };
      let msg = 'Submission failed';
      if (e?.response?.data) {
        const d = e.response.data as Record<string, unknown>;
        if (typeof d.detail === 'string') msg = d.detail;
        else msg = Object.entries(d)
          .map(([, v]) => (Array.isArray(v) ? v.join(', ') : String(v)))
          .join(' ');
      } else if (e?.message) msg = e.message;
      addToast(String(msg), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-heading text-2xl font-bold">Raise Complaint</h1>
      <motion.div
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex gap-2 mb-6"
      >
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`h-2 flex-1 rounded-full ${step >= s ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-700'}`}
          />
        ))}
      </motion.div>

      <Card>
        <CardHeader>
          <CardTitle>Step {step} of 3</CardTitle>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {step === 1 && 'Choose category and priority'}
            {step === 2 && 'Describe your issue'}
            {step === 3 && 'Review and submit'}
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {step === 1 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <div>
                  <Label>Category</Label>
                  <Select {...register('category', { valueAsNumber: true })} className="mt-1">
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.department_name})</option>
                    ))}
                  </Select>
                  {errors.category && <p className="text-sm text-destructive mt-1">{errors.category.message}</p>}
                </div>
                <div>
                  <Label>Priority</Label>
                  <Select {...register('priority')} className="mt-1">
                    {priorities.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="anon" {...register('is_anonymous')} className="rounded" />
                  <Label htmlFor="anon">Submit anonymously</Label>
                </div>
                <Button type="button" onClick={() => setStep(2)}>Next</Button>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <div>
                  <Label>Sub-category (optional)</Label>
                  <Input {...register('sub_category')} className="mt-1" />
                </div>
                <div>
                  <Label>Title</Label>
                  <Input {...register('title')} className="mt-1" placeholder="Brief title" />
                  {errors.title && <p className="text-sm text-destructive mt-1">{errors.title.message}</p>}
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea {...register('description')} className="mt-1" rows={5} placeholder="Describe the issue in detail" />
                  {errors.description && <p className="text-sm text-destructive mt-1">{errors.description.message}</p>}
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setStep(1)}>Back</Button>
                  <Button type="button" onClick={() => setStep(3)}>Next</Button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-400">Review your complaint and submit.</p>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setStep(2)}>Back</Button>
                  <Button type="submit" disabled={loading}>{loading ? 'Submitting...' : 'Submit Complaint'}</Button>
                </div>
              </motion.div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
