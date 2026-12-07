import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, DoorOpen, Download, FileSpreadsheet, Lock, Upload } from 'lucide-react';
import { campusApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { cn } from '../../lib/utils';

type LiveRoom = {
  id: number;
  room_number: string;
  block: string;
  room_type: string;
  room_type_label: string;
  capacity: number;
  facilities: string;
  is_free: boolean;
  current_class: { course_code: string; faculty_name: string; until: string } | null;
  next_class: { course_code: string; at: string } | null;
};

const DAYS = [
  { v: '0', l: 'Monday' },
  { v: '1', l: 'Tuesday' },
  { v: '2', l: 'Wednesday' },
  { v: '3', l: 'Thursday' },
  { v: '4', l: 'Friday' },
  { v: '5', l: 'Saturday' },
];

export default function RoomFinder() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isStaff = user?.role === 'dept_admin' || user?.role === 'super_admin';
  const [rooms, setRooms] = useState<LiveRoom[]>([]);
  const [blocks, setBlocks] = useState<string[]>([]);
  const [freeCount, setFreeCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [checkedTime, setCheckedTime] = useState('');
  const [loading, setLoading] = useState(true);

  const [day, setDay] = useState('');
  const [time, setTime] = useState('');
  const [block, setBlock] = useState('');
  const [roomType, setRoomType] = useState('');
  const csvRef = useRef<HTMLInputElement | null>(null);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (day) params.day = day;
      if (time) params.time = time;
      if (block) params.block = block;
      if (roomType) params.room_type = roomType;
      const { data } = await campusApi.roomsLive(params);
      setRooms(data.results || []);
      setBlocks(data.blocks || []);
      setFreeCount(data.free_count || 0);
      setTotalCount(data.total_count || 0);
      setCheckedTime(data.checked_time || '');
    } catch {
      addToast('Failed to load live room availability', 'error');
    } finally {
      setLoading(false);
    }
  }, [day, time, block, roomType, addToast]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const handleUploadCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await campusApi.roomsImportCsv(fd);
      addToast(`Updated ${data.total_rooms} rooms & ${data.imported_slots} timetable slots from CSV!`, 'success');
      loadRooms();
    } catch {
      addToast('Failed to import university timetable CSV', 'error');
    } finally {
      if (csvRef.current) csvRef.current.value = '';
    }
  };

  const downloadTemplate = () => {
    const csv = 'room_number,block,room_type,capacity,day,start_time,end_time,course_code,department,faculty_name\nA-101,A-Block,classroom,60,Monday,09:00,10:00,CSE-301,SOET,Dr. R. Sharma\nB-105,B-Block,lab,45,Monday,10:00,12:00,CSE-311L,SOET,Prof. K. Mehta\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'university_timetable_sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <DoorOpen className="h-7 w-7 text-emerald-500" />
            Live Empty Study Room & Open Lab Finder
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {freeCount} of {totalCount} rooms free {checkedTime ? `at ${checkedTime}` : 'right now'} — powered by university timetable data.
          </p>
        </div>
        {isStaff && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={downloadTemplate} className="gap-1.5">
              <Download className="h-3.5 w-3.5" /> Timetable CSV
            </Button>
            <Button type="button" size="sm" onClick={() => csvRef.current?.click()} className="gap-1.5">
              <Upload className="h-3.5 w-3.5" /> Upload University CSV
            </Button>
            <input ref={csvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleUploadCsv} />
          </div>
        )}
      </div>

      {/* Filters */}
      <Card className="glass-box">
        <CardContent className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Select value={day} onChange={(e) => setDay(e.target.value)}>
            <option value="">Today (Live)</option>
            {DAYS.map((d) => <option key={d.v} value={d.v}>{d.l}</option>)}
          </Select>
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Check Time" />
          <Select value={block} onChange={(e) => setBlock(e.target.value)}>
            <option value="">All Blocks</option>
            {blocks.map((b) => <option key={b} value={b}>{b}</option>)}
          </Select>
          <Select value={roomType} onChange={(e) => setRoomType(e.target.value)}>
            <option value="">All Room Types</option>
            <option value="classroom">Classrooms</option>
            <option value="lab">Computer / Tech Labs</option>
            <option value="seminar_hall">Seminar Halls</option>
            <option value="study_zone">Quiet Study Zones</option>
          </Select>
        </CardContent>
      </Card>

      {loading ? (
        <Card className="glass-box"><CardContent className="p-8 text-center text-sm">Checking campus timetable...</CardContent></Card>
      ) : rooms.length === 0 ? (
        <Card className="glass-box">
          <CardContent className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
            {isStaff
              ? 'No rooms or university timetable uploaded yet. Click "Upload University CSV" above to populate classrooms & open labs.'
              : 'No university timetable uploaded yet. Live free rooms & open labs will appear here once your department uploads the schedule.'}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((rm) => (
            <motion.div key={rm.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <Card
                className={cn(
                  'glass-box-hover h-full border-2',
                  rm.is_free ? 'border-emerald-500/40' : 'border-rose-500/30 opacity-85'
                )}
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold">{rm.room_number}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {rm.block} • {rm.room_type_label} • {rm.capacity} seats
                      </p>
                    </div>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold',
                        rm.is_free
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                      )}
                    >
                      {rm.is_free ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      {rm.is_free ? 'FREE NOW' : 'OCCUPIED'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300">{rm.facilities}</p>

                  {rm.current_class ? (
                    <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>In use: <strong>{rm.current_class.course_code}</strong> until {rm.current_class.until}</span>
                    </div>
                  ) : rm.next_class ? (
                    <div className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                      <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                      <span>Free until <strong>{rm.next_class.at}</strong> ({rm.next_class.course_code})</span>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                      Open all day for quiet study!
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
