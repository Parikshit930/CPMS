import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HelpCircle,
  MessageSquarePlus,
  Search,
  Send,
  ThumbsUp,
  Upload,
  UserCheck,
} from 'lucide-react';
import { campusApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select } from '../../components/ui/select';
import { Textarea } from '../../components/ui/textarea';
import { cn } from '../../lib/utils';

type FacultyCabin = {
  id: number;
  name: string;
  department: string;
  designation: string;
  cabin_number: string;
  block: string;
  status: 'available' | 'in_lecture' | 'busy' | 'away';
  office_hours: string;
  note: string;
};

type DoubtReply = {
  id: number;
  author_name: string;
  author_role: string;
  body: string;
  is_helpful: boolean;
  created_at: string;
};

type DoubtPost = {
  id: number;
  author: number;
  author_name: string;
  subject: string;
  course: string;
  title: string;
  description: string;
  is_resolved: boolean;
  replies: DoubtReply[];
  created_at: string;
};

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  available: { label: 'Available in Cabin', cls: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300' },
  in_lecture: { label: 'In Lecture', cls: 'bg-amber-500/20 text-amber-700 dark:text-amber-300' },
  busy: { label: 'Busy / Meeting', cls: 'bg-rose-500/20 text-rose-700 dark:text-rose-300' },
  away: { label: 'Away / Leave', cls: 'bg-slate-500/20 text-slate-600 dark:text-slate-300' },
};

export default function DoubtsCabins() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [tab, setTab] = useState<'cabins' | 'doubts'>('cabins');
  const [cabins, setCabins] = useState<FacultyCabin[]>([]);
  const [doubts, setDoubts] = useState<DoubtPost[]>([]);
  const [query, setQuery] = useState('');
  const csvRef = useRef<HTMLInputElement | null>(null);

  // New Doubt
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  const isStaff = user?.role === 'dept_admin' || user?.role === 'super_admin';

  const loadAll = useCallback(async () => {
    try {
      const params = query.trim() ? { q: query.trim() } : undefined;
      const [cRes, dRes] = await Promise.all([
        campusApi.cabinsList(params),
        campusApi.doubtsList(params),
      ]);
      setCabins(cRes.data.results || []);
      setDoubts(dRes.data.results || []);
    } catch {
      addToast('Failed to load cabins & doubts', 'error');
    }
  }, [query, addToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCabinStatus = async (id: number, status: string) => {
    try {
      const { data } = await campusApi.cabinStatus(id, { status });
      setCabins((prev) => prev.map((c) => (c.id === id ? data : c)));
      addToast('Cabin status updated!', 'success');
    } catch {
      addToast('Could not update status', 'error');
    }
  };

  const handleCabinCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await campusApi.cabinsImportCsv(fd);
      setCabins(data.results || []);
      addToast(`Imported ${data.imported} faculty cabins from CSV!`, 'success');
    } catch {
      addToast('Cabin CSV import failed', 'error');
    } finally {
      if (csvRef.current) csvRef.current.value = '';
    }
  };

  const handleCreateDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !title.trim() || !description.trim()) return;
    try {
      await campusApi.doubtCreate({
        subject: subject.trim(),
        course: user?.course || 'B.Tech',
        title: title.trim(),
        description: description.trim(),
      });
      setSubject('');
      setTitle('');
      setDescription('');
      addToast('Doubt posted to campus board!', 'success');
      loadAll();
    } catch {
      addToast('Could not post doubt', 'error');
    }
  };

  const handleReply = async (doubtId: number) => {
    const body = (replyDrafts[doubtId] || '').trim();
    if (!body) return;
    try {
      await campusApi.doubtReply(doubtId, body);
      setReplyDrafts((prev) => ({ ...prev, [doubtId]: '' }));
      addToast('Answer posted!', 'success');
      loadAll();
    } catch {
      addToast('Failed to post reply', 'error');
    }
  };

  const handleMarkHelpful = async (doubtId: number, replyId: number) => {
    try {
      const { data } = await campusApi.doubtMarkHelpful(doubtId, replyId);
      setDoubts((prev) => prev.map((d) => (d.id === doubtId ? data : d)));
      addToast('Marked helpful! Helper earned +15 XP & Doubt Solver badge!', 'success');
    } catch {
      addToast('Only the doubt author or faculty can mark helpful', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Peer Doubt Board & Faculty Cabins
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Check live professor cabin availability before walking across blocks, or solve peer doubts for +15 XP!
          </p>
        </div>
        <div className="flex rounded-2xl glass-subtle p-1 self-start">
          <button
            type="button"
            onClick={() => setTab('cabins')}
            className={cn(
              'px-4 py-2 rounded-xl text-xs font-semibold transition-all',
              tab === 'cabins' ? 'bg-primary text-white shadow' : 'text-slate-700 dark:text-slate-300'
            )}
          >
            Faculty Cabins ({cabins.filter((c) => c.status === 'available').length} Free)
          </button>
          <button
            type="button"
            onClick={() => setTab('doubts')}
            className={cn(
              'px-4 py-2 rounded-xl text-xs font-semibold transition-all',
              tab === 'doubts' ? 'bg-primary text-white shadow' : 'text-slate-700 dark:text-slate-300'
            )}
          >
            Peer Doubt Board ({doubts.length})
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <Card className="glass-box">
        <CardContent className="p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder={tab === 'cabins' ? 'Search professor, department, or cabin...' : 'Search subject or doubt...'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {tab === 'cabins' && isStaff && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const csv = 'name,department,designation,cabin_number,block,status,office_hours,note\nDr. Ritu Sharma,CSE,Professor,A-210,A-Block,available,10:00 AM - 04:00 PM,Open for doubts\n';
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'faculty_cabins_sample.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="gap-1.5"
              >
                <Download className="h-3.5 w-3.5" /> Cabins CSV
              </Button>
              <Button type="button" size="sm" onClick={() => csvRef.current?.click()} className="gap-1.5">
                <Upload className="h-3.5 w-3.5" /> Upload CSV
              </Button>
              <input ref={csvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCabinCsv} />
            </div>
          )}
        </CardContent>
      </Card>

      {tab === 'cabins' ? (
        cabins.length === 0 ? (
          <Card className="glass-box">
            <CardContent className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
              {isStaff
                ? 'No faculty cabins uploaded yet. Click "Upload CSV" above to publish the faculty cabin directory.'
                : 'No faculty cabin directory uploaded yet. Live professor availability will appear here once published by your department.'}
            </CardContent>
          </Card>
        ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cabins.map((c) => {
            const st = STATUS_BADGE[c.status] || STATUS_BADGE.available;
            return (
              <Card key={c.id} className="glass-box-hover">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-base flex items-center gap-1.5">
                        <UserCheck className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2]" />
                        {c.name}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {c.designation} • {c.department}
                      </p>
                    </div>
                    <span className={cn('text-[11px] font-bold px-2.5 py-1 rounded-full', st.cls)}>
                      {st.label}
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-slate-700 dark:text-slate-200">
                    <p><strong>Cabin:</strong> {c.cabin_number} ({c.block})</p>
                    <p><strong>Hours:</strong> {c.office_hours}</p>
                    {c.note && <p className="italic text-slate-500">&ldquo;{c.note}&rdquo;</p>}
                  </div>
                  {isStaff && (
                    <Select
                      value={c.status}
                      onChange={(e) => handleCabinStatus(c.id, e.target.value)}
                      className="text-xs h-8"
                    >
                      <option value="available">Available in Cabin</option>
                      <option value="in_lecture">In Lecture</option>
                      <option value="busy">Busy / Meeting</option>
                      <option value="away">Away / Leave</option>
                    </Select>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
        )
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="glass-box lg:col-span-4 h-fit">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquarePlus className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2]" /> Ask a Subject Doubt
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateDoubt} className="space-y-3">
                <div>
                  <Label>Subject</Label>
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Data Structures" required />
                </div>
                <div>
                  <Label>Question Title</Label>
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="How does Dijkstra handle negative weights?" required />
                </div>
                <div>
                  <Label>Details</Label>
                  <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Explain what you tried..." required />
                </div>
                <Button type="submit" className="w-full">Post Doubt</Button>
              </form>
            </CardContent>
          </Card>

          <div className="lg:col-span-8 space-y-4">
            {doubts.length === 0 ? (
              <Card className="glass-box">
                <CardContent className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
                  No doubts posted yet. Ask a question on the left!
                </CardContent>
              </Card>
            ) : (
              doubts.map((d) => (
                <Card key={d.id} className="glass-box">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-primary/15 text-primary dark:bg-white/15 dark:text-white">
                            {d.subject}
                          </span>
                          <span className="text-xs text-slate-500">by {d.author_name}</span>
                        </div>
                        <h3 className="font-semibold text-base mt-1 flex items-center gap-1.5">
                          <HelpCircle className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2] shrink-0" />
                          {d.title}
                        </h3>
                      </div>
                      {d.is_resolved && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Resolved
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200">{d.description}</p>

                    {d.replies.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-white/30">
                        {d.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className={cn(
                              'rounded-xl p-3 text-sm flex items-start justify-between gap-3',
                              rep.is_helpful
                                ? 'bg-emerald-500/15 border border-emerald-500/40'
                                : 'bg-white/50 dark:bg-white/5'
                            )}
                          >
                            <div>
                              <p className="text-xs font-semibold">
                                {rep.author_name}{' '}
                                {rep.is_helpful && <span className="text-emerald-600 dark:text-emerald-300">• ★ Helpful (+15 XP)</span>}
                              </p>
                              <p className="mt-0.5">{rep.body}</p>
                            </div>
                            {!rep.is_helpful && (d.author === user?.id || isStaff) && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => handleMarkHelpful(d.id, rep.id)}
                                className="gap-1 shrink-0 text-xs"
                              >
                                <ThumbsUp className="h-3 w-3" /> Helpful
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2 pt-1">
                      <Input
                        placeholder="Write a helpful answer..."
                        value={replyDrafts[d.id] || ''}
                        onChange={(e) => setReplyDrafts((p) => ({ ...p, [d.id]: e.target.value }))}
                      />
                      <Button type="button" size="sm" onClick={() => handleReply(d.id)} className="gap-1.5">
                        <Send className="h-3.5 w-3.5" /> Reply
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
