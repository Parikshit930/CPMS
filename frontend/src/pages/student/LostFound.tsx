import { useCallback, useEffect, useState } from 'react';
import { Camera, CheckCircle2, MapPin, PackageSearch, Sparkles, Tag } from 'lucide-react';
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

type LostFoundItem = {
  id: number;
  reporter: number;
  reporter_name: string;
  item_type: 'lost' | 'found';
  title: string;
  description: string;
  photo_url: string;
  tags_list: string[];
  block: string;
  location_detail: string;
  status: 'open' | 'claimed' | 'handed_over';
  handed_over_to: string;
  handed_over_at: string | null;
  created_at: string;
};

export default function LostFound() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isStaff = user?.role === 'dept_admin' || user?.role === 'super_admin';
  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Form
  const [itemType, setItemType] = useState<'found' | 'lost'>('found');
  const [title, setTitle] = useState('');
  const [block, setBlock] = useState('');
  const [locationDetail, setLocationDetail] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = filter ? { item_type: filter } : undefined;
      const { data } = await campusApi.lostFoundList(params);
      setItems(data.results || []);
    } catch {
      addToast('Failed to load Lost & Found items', 'error');
    } finally {
      setLoading(false);
    }
  }, [filter, addToast]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('item_type', itemType);
      fd.append('title', title.trim());
      if (block.trim()) fd.append('block', block.trim());
      if (locationDetail.trim()) fd.append('location_detail', locationDetail.trim());
      if (description.trim()) fd.append('description', description.trim());
      if (photo) fd.append('photo', photo);
      const { data } = await campusApi.lostFoundCreate(fd);
      addToast(`Posted & AI auto-tagged: ${(data.tags_list || []).join(', ')}`, 'success');
      setTitle('');
      setBlock('');
      setLocationDetail('');
      setDescription('');
      setPhoto(null);
      loadItems();
    } catch {
      addToast('Failed to post item', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHandover = async (id: number) => {
    const receiver = window.prompt('Enter student/staff name receiving this item (Verified Handover):');
    if (receiver === null) return;
    try {
      const { data } = await campusApi.lostFoundHandover(id, receiver.trim() || 'Verified Owner');
      setItems((prev) => prev.map((it) => (it.id === id ? data : it)));
      addToast('Verified handover logged!', 'success');
    } catch {
      addToast('Could not log handover', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <PackageSearch className="h-7 w-7 text-[#5C162E] dark:text-[#F2C6D2]" />
            Smart Campus Lost & Found (AI Auto-Tag)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Snap a photo of a lost ID card, earbuds, or notebook — AI auto-tags the item & block and logs verified handovers.
          </p>
        </div>
        <div className="flex rounded-2xl glass-subtle p-1 self-start">
          {[
            { v: '', l: 'All' },
            { v: 'found', l: 'Found' },
            { v: 'lost', l: 'Lost' },
          ].map((opt) => (
            <button
              key={opt.l}
              type="button"
              onClick={() => setFilter(opt.v)}
              className={cn(
                'px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all',
                filter === opt.v ? 'bg-primary text-white shadow' : 'text-slate-700 dark:text-slate-300'
              )}
            >
              {opt.l}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="glass-box lg:col-span-4 h-fit">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Camera className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2]" /> Report Item (Auto-Tagged)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <Label>Report Type</Label>
                <Select value={itemType} onChange={(e) => setItemType(e.target.value as 'found' | 'lost')}>
                  <option value="found">I Found Something</option>
                  <option value="lost">I Lost Something</option>
                </Select>
              </div>
              <div>
                <Label>Item Name</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Boat Earbuds / Nexora ID Card" required />
              </div>
              <div>
                <Label>Block (optional — AI detects too)</Label>
                <Input value={block} onChange={(e) => setBlock(e.target.value)} placeholder="e.g. A-Block, Library, Cafeteria" />
              </div>
              <div>
                <Label>Exact Spot</Label>
                <Input value={locationDetail} onChange={(e) => setLocationDetail(e.target.value)} placeholder="e.g. Near Room A-204" />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Color, brand, or sticker details..." />
              </div>
              <div>
                <Label>Snap / Upload Photo</Label>
                <Input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
              </div>
              <Button type="submit" disabled={submitting} className="w-full gap-1.5">
                <Sparkles className="h-4 w-4" />
                {submitting ? 'Auto-Tagging...' : 'Post & Auto-Tag'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-8 grid gap-4 sm:grid-cols-2">
          {loading ? (
            <Card className="glass-box sm:col-span-2"><CardContent className="p-8 text-center text-sm">Loading...</CardContent></Card>
          ) : items.length === 0 ? (
            <Card className="glass-box sm:col-span-2">
              <CardContent className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
                No Lost & Found reports yet.
              </CardContent>
            </Card>
          ) : (
            items.map((it) => (
              <Card key={it.id} className="glass-box-hover overflow-hidden flex flex-col justify-between">
                {it.photo_url && (
                  <img
                    src={getMediaUrl(it.photo_url)}
                    alt={it.title}
                    className="h-40 w-full object-cover border-b border-white/30"
                  />
                )}
                <CardContent className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full',
                          it.item_type === 'found'
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        )}
                      >
                        {it.item_type}
                      </span>
                      {it.status === 'handed_over' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Handed Over
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-base">{it.title}</h3>
                    {it.description && <p className="text-xs text-slate-600 dark:text-slate-300">{it.description}</p>}
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#5C162E] dark:text-[#F2C6D2]" />
                      {it.block} {it.location_detail ? `• ${it.location_detail}` : ''}
                    </p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {it.tags_list.map((tag) => (
                        <span key={tag} className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-primary/10 text-primary dark:bg-white/10 dark:text-white font-medium">
                          <Tag className="h-2.5 w-2.5" /> {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {it.status === 'handed_over' ? (
                    <div className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                      Verified Handover to <strong>{it.handed_over_to}</strong>
                    </div>
                  ) : (isStaff || it.reporter === user?.id) ? (
                    <Button type="button" size="sm" variant="outline" onClick={() => handleHandover(it.id)} className="w-full mt-2">
                      Log Verified Handover
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
