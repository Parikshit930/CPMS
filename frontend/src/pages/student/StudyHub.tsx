import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BadgeCheck,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ExternalLink,
  FileText,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Upload,
  X,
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
import { cn, getMediaUrl } from '../../lib/utils';

type StudyResource = {
  id: number;
  title: string;
  resource_type: 'pyq' | 'notes' | 'lab_manual';
  course: string;
  semester: string;
  subject: string;
  year: string;
  file_url: string;
  external_url: string;
  content_text: string;
  uploaded_by_name: string;
  is_verified: boolean;
  downloads_count: number;
  created_at: string;
};

type Flashcard = {
  id: number;
  front: string;
  back: string;
  hint: string;
};

export default function StudyHub() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [resources, setResources] = useState<StudyResource[]>([]);
  const [filterType, setFilterType] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);

  // Upload form
  const [title, setTitle] = useState('');
  const [resType, setResType] = useState<'pyq' | 'notes' | 'lab_manual'>('pyq');
  const [course, setCourse] = useState('B.Tech CSE');
  const [semester, setSemester] = useState('Sem 4');
  const [subject, setSubject] = useState('');
  const [year, setYear] = useState('2025');
  const [externalUrl, setExternalUrl] = useState('');
  const [contentText, setContentText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Flashcards modal
  const [fcOpen, setFcOpen] = useState(false);
  const [fcResourceId, setFcResourceId] = useState<number>(0);
  const [fcTitle, setFcTitle] = useState('');
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const isStaff = user?.role === 'dept_admin' || user?.role === 'super_admin';

  const loadResources = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (filterType) params.resource_type = filterType;
      if (query.trim()) params.q = query.trim();
      const { data } = await campusApi.resourcesList(params);
      setResources(data.results || []);
    } catch {
      addToast('Failed to load study hub', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterType, query, addToast]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subject.trim()) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('resource_type', resType);
      fd.append('course', course.trim());
      fd.append('semester', semester.trim());
      fd.append('subject', subject.trim());
      fd.append('year', year.trim());
      if (externalUrl.trim()) fd.append('external_url', externalUrl.trim());
      if (contentText.trim()) fd.append('content_text', contentText.trim());
      if (file) fd.append('file', file);
      await campusApi.resourcesCreate(fd);
      addToast('Study resource shared!', 'success');
      setTitle('');
      setSubject('');
      setExternalUrl('');
      setContentText('');
      setFile(null);
      setShowUpload(false);
      loadResources();
    } catch {
      addToast('Failed to upload study resource', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openFlashcards = async (res: StudyResource) => {
    try {
      const { data } = await campusApi.resourceFlashcards(res.id);
      setFcResourceId(res.id);
      setFcTitle(data.title);
      setCards(data.cards || []);
      setCardIdx(0);
      setFlipped(false);
      setFcOpen(true);
    } catch {
      addToast('Could not generate flashcards', 'error');
    }
  };

  const finishFlashcards = async () => {
    try {
      const { data } = await campusApi.flashcardComplete(fcResourceId);
      if (data.awarded_xp > 0) {
        addToast(`Revision complete! +${data.awarded_xp} Leaderboard XP earned!`, 'success');
      } else {
        addToast('Revision set completed! (Daily XP already claimed for this set)', 'success');
      }
      setFcOpen(false);
    } catch {
      setFcOpen(false);
    }
  };

  const toggleVerify = async (id: number) => {
    try {
      const { data } = await campusApi.resourceVerify(id);
      setResources((prev) => prev.map((r) => (r.id === id ? data : r)));
    } catch {
      addToast('Verification failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <BookOpen className="h-7 w-7 text-[#5C162E] dark:text-[#F2C6D2]" />
            Verified PYQ, Notes & 5-Min AI Flashcard Hub
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Browse past year question papers, unit notes & lab manuals — launch 5-minute flashcards to earn Leaderboard XP.
          </p>
        </div>
        <Button type="button" onClick={() => setShowUpload((s) => !s)} className="gap-2 self-start">
          <Plus className="h-4 w-4" />
          {showUpload ? 'Close Form' : 'Share PYQ / Notes'}
        </Button>
      </div>

      {showUpload && (
        <Card className="glass-box">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Upload className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2]" /> Upload Study Material
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. OS End-Term PYQ 2025" required />
              </div>
              <div>
                <Label>Type</Label>
                <Select value={resType} onChange={(e) => setResType(e.target.value as 'pyq' | 'notes' | 'lab_manual')}>
                  <option value="pyq">Previous Year Question Paper (PYQ)</option>
                  <option value="notes">Unit Notes</option>
                  <option value="lab_manual">Lab Manual</option>
                </Select>
              </div>
              <div>
                <Label>Subject</Label>
                <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Operating Systems" required />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label>Course</Label>
                  <Input value={course} onChange={(e) => setCourse(e.target.value)} />
                </div>
                <div>
                  <Label>Semester</Label>
                  <Input value={semester} onChange={(e) => setSemester(e.target.value)} />
                </div>
                <div>
                  <Label>Year</Label>
                  <Input value={year} onChange={(e) => setYear(e.target.value)} />
                </div>
              </div>
              <div>
                <Label>PDF / Image File (optional)</Label>
                <Input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              </div>
              <div>
                <Label>Or Drive / Resource Link (optional)</Label>
                <Input value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="https://..." />
              </div>
              <div className="sm:col-span-2">
                <Label>Key Topics / Flashcard Summary (optional — powers AI Flashcards)</Label>
                <Textarea
                  rows={3}
                  value={contentText}
                  onChange={(e) => setContentText(e.target.value)}
                  placeholder="Deadlock: Situation where processes wait indefinitely. Paging: Memory management scheme..."
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Uploading...' : 'Publish Resource'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search & Filter */}
      <Card className="glass-box">
        <CardContent className="p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search by subject, course, or title..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="sm:w-56">
            <option value="">All Resource Types</option>
            <option value="pyq">PYQs</option>
            <option value="notes">Unit Notes</option>
            <option value="lab_manual">Lab Manuals</option>
          </Select>
        </CardContent>
      </Card>

      {loading ? (
        <Card className="glass-box"><CardContent className="p-8 text-center text-sm">Loading study hub...</CardContent></Card>
      ) : resources.length === 0 ? (
        <Card className="glass-box">
          <CardContent className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
            No PYQs or notes found yet. Click &ldquo;Share PYQ / Notes&rdquo; to upload the first one!
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resources.map((r) => (
            <Card key={r.id} className="glass-box-hover flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-lg bg-primary/15 text-primary dark:bg-white/15 dark:text-white">
                    {r.resource_type.replace('_', ' ')}
                  </span>
                  {r.is_verified && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <BadgeCheck className="h-3.5 w-3.5" /> Verified
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-semibold text-base line-clamp-2">{r.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {r.subject} • {r.course} • {r.semester} {r.year ? `(${r.year})` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Shared by {r.uploaded_by_name}</p>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openFlashcards(r)}
                    className="gap-1.5 flex-1"
                  >
                    <BrainCircuit className="h-3.5 w-3.5" /> 5-Min Flashcards (+25 XP)
                  </Button>
                  {(r.file_url || r.external_url) && (
                    <a
                      href={r.file_url ? getMediaUrl(r.file_url) : r.external_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Button type="button" size="sm" variant="outline" className="gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </a>
                  )}
                  {isStaff && (
                    <Button type="button" size="sm" variant="outline" onClick={() => toggleVerify(r.id)}>
                      {r.is_verified ? 'Unverify' : 'Verify'}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 5-Min AI Flashcards Modal */}
      <AnimatePresence>
        {fcOpen && cards.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 16 }}
              className="w-full max-w-lg rounded-3xl border border-white/25 bg-gradient-to-br from-[#2B1018] via-[#1B0C12] to-[#12080C] text-white p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-amber-300 font-semibold flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5" /> 5-Min AI Flashcard Mode
                  </p>
                  <h3 className="font-bold text-lg truncate">{fcTitle}</h3>
                </div>
                <button type="button" onClick={() => setFcOpen(false)} className="p-1.5 rounded-xl hover:bg-white/10">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div
                onClick={() => setFlipped((f) => !f)}
                className={cn(
                  'min-h-[190px] rounded-2xl border p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all',
                  flipped
                    ? 'border-emerald-400/50 bg-emerald-500/15'
                    : 'border-white/25 bg-white/10 hover:bg-white/15'
                )}
              >
                <span className="text-[11px] uppercase tracking-wider text-amber-300 mb-2">
                  {flipped ? 'Answer / Concept' : `Card ${cardIdx + 1} of ${cards.length} • Tap to Flip`}
                </span>
                <p className="text-base sm:text-lg font-semibold leading-relaxed">
                  {flipped ? cards[cardIdx].back : cards[cardIdx].front}
                </p>
                <p className="text-xs text-slate-300 mt-3">{cards[cardIdx].hint}</p>
              </div>

              <div className="flex items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setFlipped(false);
                    setCardIdx((i) => Math.max(0, i - 1));
                  }}
                  disabled={cardIdx === 0}
                  className="border-white/25 text-white hover:bg-white/10"
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setFlipped((f) => !f)}
                  className="text-amber-300 hover:bg-white/10 gap-1.5"
                >
                  <RotateCw className="h-4 w-4" /> Flip
                </Button>
                {cardIdx < cards.length - 1 ? (
                  <Button
                    type="button"
                    onClick={() => {
                      setFlipped(false);
                      setCardIdx((i) => i + 1);
                    }}
                  >
                    Next Card
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={finishFlashcards}
                    className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold gap-1.5"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Finish (+25 XP)
                  </Button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
