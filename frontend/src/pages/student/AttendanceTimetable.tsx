import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  QrCode,
  Trash2,
  Upload,
} from 'lucide-react';
import { campusApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { FacultyLiveQRSection, StudentQRScannerModal } from '../../components/ZeroProxyAttendance';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select } from '../../components/ui/select';
import { cn } from '../../lib/utils';

type AttendanceCourse = {
  id: number;
  course_code: string;
  course_name: string;
  faculty_name: string;
  total_classes: number;
  attended_classes: number;
  target_percent: number;
  percentage: number;
  safe_bunk: number;
  needed_to_attend: number;
  health_message: string;
};

type TimetableSlot = {
  id: number;
  day_of_week: number;
  start_time_str: string;
  end_time_str: string;
  course_code: string;
  course_name: string;
  room_number: string;
  faculty_name: string;
};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function downloadSampleCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AttendanceTimetable() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isStaff = user?.role === 'dept_admin' || user?.role === 'super_admin';

  const [tab, setTab] = useState<'attendance' | 'timetable'>('attendance');
  const [scanOpen, setScanOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    const pyDay = (new Date().getDay() + 6) % 7;
    return pyDay < 6 ? pyDay : 0;
  });
  const [courses, setCourses] = useState<AttendanceCourse[]>([]);
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [targetStudentEmail, setTargetStudentEmail] = useState('');

  const attCsvRef = useRef<HTMLInputElement | null>(null);
  const ttCsvRef = useRef<HTMLInputElement | null>(null);

  // Faculty Add Course state
  const [courseCode, setCourseCode] = useState('');
  const [courseName, setCourseName] = useState('');
  const [facultyName, setFacultyName] = useState('');
  const [totalClasses, setTotalClasses] = useState('20');
  const [attendedClasses, setAttendedClasses] = useState('16');
  const [targetPercent, setTargetPercent] = useState('75');

  // Faculty Add Timetable state
  const [dayOfWeek, setDayOfWeek] = useState('0');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [ttCode, setTtCode] = useState('');
  const [ttName, setTtName] = useState('');
  const [ttRoom, setTtRoom] = useState('');
  const [ttFaculty, setTtFaculty] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [aRes, tRes] = await Promise.all([
        campusApi.attendanceList(),
        campusApi.timetableList(),
      ]);
      setCourses(aRes.data.results || []);
      setSlots(tRes.data.results || []);
    } catch {
      addToast('Failed to load attendance & timetable', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim() || !courseName.trim()) return;
    try {
      await campusApi.attendanceCreate({
        course_code: courseCode.trim().toUpperCase(),
        course_name: courseName.trim(),
        faculty_name: facultyName.trim(),
        total_classes: Number(totalClasses) || 0,
        attended_classes: Number(attendedClasses) || 0,
        target_percent: Number(targetPercent) || 75,
        ...(targetStudentEmail.trim() ? { student_email: targetStudentEmail.trim() } : {}),
      });
      setCourseCode('');
      setCourseName('');
      setFacultyName('');
      addToast('Subject attendance saved!', 'success');
      loadAll();
    } catch {
      addToast('Could not save subject', 'error');
    }
  };

  const handleMark = async (id: number, action: 'present' | 'absent') => {
    try {
      const { data } = await campusApi.attendanceMark(id, action);
      setCourses((prev) => prev.map((c) => (c.id === id ? data : c)));
    } catch {
      addToast('Failed to update attendance', 'error');
    }
  };

  const handleDeleteCourse = async (id: number) => {
    try {
      await campusApi.attendanceDelete(id);
      setCourses((prev) => prev.filter((c) => c.id !== id));
    } catch {
      addToast('Could not delete course', 'error');
    }
  };

  const handleAttendanceCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (targetStudentEmail.trim()) fd.append('target_student_email', targetStudentEmail.trim());
      const { data } = await campusApi.attendanceImportCsv(fd);
      addToast(`Imported ${data.imported} subjects for ${data.students_updated ?? 1} student(s)!`, 'success');
      loadAll();
    } catch {
      addToast('CSV import failed. Check column headers.', 'error');
    } finally {
      if (attCsvRef.current) attCsvRef.current.value = '';
    }
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ttCode.trim() || !ttName.trim()) return;
    try {
      await campusApi.timetableCreate({
        day_of_week: Number(dayOfWeek),
        start_time: startTime,
        end_time: endTime,
        course_code: ttCode.trim().toUpperCase(),
        course_name: ttName.trim(),
        room_number: ttRoom.trim(),
        faculty_name: ttFaculty.trim(),
        ...(targetStudentEmail.trim() ? { student_email: targetStudentEmail.trim() } : {}),
      });
      setTtCode('');
      setTtName('');
      setTtRoom('');
      setTtFaculty('');
      addToast('Lecture added to timetable!', 'success');
      loadAll();
    } catch {
      addToast('Could not add class slot', 'error');
    }
  };

  const handleDeleteSlot = async (id: number) => {
    try {
      await campusApi.timetableDelete(id);
      setSlots((prev) => prev.filter((s) => s.id !== id));
    } catch {
      addToast('Could not delete slot', 'error');
    }
  };

  const handleTimetableCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (targetStudentEmail.trim()) fd.append('target_student_email', targetStudentEmail.trim());
      const { data } = await campusApi.timetableImportCsv(fd);
      addToast(`Imported ${data.imported} timetable slots for ${data.students_updated ?? 1} student(s)!`, 'success');
      loadAll();
    } catch {
      addToast('Timetable CSV import failed.', 'error');
    } finally {
      if (ttCsvRef.current) ttCsvRef.current.value = '';
    }
  };

  const overallTotal = courses.reduce((s, c) => s + c.total_classes, 0);
  const overallAttended = courses.reduce((s, c) => s + c.attended_classes, 0);
  const overallPct = overallTotal > 0 ? Math.round((overallAttended / overallTotal) * 1000) / 10 : 100;
  const safeCount = courses.filter((c) => c.percentage >= c.target_percent).length;
  const riskCount = courses.length - safeCount;
  const daySlots = slots.filter((s) => s.day_of_week === selectedDay);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            {isStaff ? 'Attendance & Timetable Manager' : 'My Attendance & Timetable'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            {isStaff
              ? 'Start live zero-proxy QR sessions, upload CSVs, or mark subject records.'
              : '75% safe margin predictor, zero-proxy QR check-in & weekly class alerts.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          {!isStaff && (
            <Button
              type="button"
              onClick={() => setScanOpen(true)}
              className="gap-1.5 bg-gradient-to-r from-[#5C162E] to-[#8C2345] text-white shadow-md"
            >
              <QrCode className="h-4 w-4" /> Scan Attendance QR
            </Button>
          )}
          <div className="flex rounded-2xl glass-subtle p-1">
            <button
              type="button"
              onClick={() => setTab('attendance')}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-semibold transition-all',
                tab === 'attendance' ? 'bg-primary text-white shadow' : 'text-slate-700 dark:text-slate-300'
              )}
            >
              Attendance ({overallPct}%)
            </button>
            <button
              type="button"
              onClick={() => setTab('timetable')}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-semibold transition-all',
                tab === 'timetable' ? 'bg-primary text-white shadow' : 'text-slate-700 dark:text-slate-300'
              )}
            >
              Timetable ({slots.length})
            </button>
          </div>
        </div>
      </div>

      {tab === 'attendance' ? (
        <div className="space-y-5">
          {isStaff && <FacultyLiveQRSection onSessionClosed={loadAll} />}
          {/* Clean Summary Strip */}
          {courses.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              <Card className="glass-box">
                <CardContent className="p-3.5 text-center">
                  <p className="text-[11px] text-slate-500">Overall</p>
                  <p className="text-xl sm:text-2xl font-bold text-primary dark:text-white">{overallPct}%</p>
                </CardContent>
              </Card>
              <Card className="glass-box">
                <CardContent className="p-3.5 text-center">
                  <p className="text-[11px] text-slate-500">Safe (&ge;75%)</p>
                  <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">{safeCount}</p>
                </CardContent>
              </Card>
              <Card className="glass-box">
                <CardContent className="p-3.5 text-center">
                  <p className="text-[11px] text-slate-500">Low (&lt;75%)</p>
                  <p className="text-xl sm:text-2xl font-bold text-rose-600 dark:text-rose-400">{riskCount}</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Faculty/Dept CSV Upload Bar */}
          {isStaff && (
            <Card className="glass-box">
              <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Faculty / Department: Upload Attendance CSV</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Leave email blank to apply to your department students, or specify one student email.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    className="w-52 h-8 text-xs"
                    placeholder="Student email (optional)"
                    value={targetStudentEmail}
                    onChange={(e) => setTargetStudentEmail(e.target.value)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadSampleCsv(
                        'attendance_sample.csv',
                        'course_code,course_name,total_classes,attended_classes,target_percent,faculty_name\nCSE-301,Algorithms,24,20,75,Dr. Ritu Sharma\n'
                      )
                    }
                    className="gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" /> Sample
                  </Button>
                  <Button type="button" size="sm" onClick={() => attCsvRef.current?.click()} className="gap-1.5">
                    <Upload className="h-3.5 w-3.5" /> Upload CSV
                  </Button>
                  <input ref={attCsvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleAttendanceCsv} />
                </div>
              </CardContent>
            </Card>
          )}

          <div className={cn('grid gap-5', isStaff ? 'lg:grid-cols-12' : 'grid-cols-1')}>
            {isStaff && (
              <Card className="glass-box lg:col-span-4 h-fit">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Plus className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2]" /> Add / Update Subject
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleAddCourse} className="space-y-3">
                    <div>
                      <Label>Course Code</Label>
                      <Input value={courseCode} onChange={(e) => setCourseCode(e.target.value)} placeholder="CSE-301" required />
                    </div>
                    <div>
                      <Label>Subject Name</Label>
                      <Input value={courseName} onChange={(e) => setCourseName(e.target.value)} placeholder="Operating Systems" required />
                    </div>
                    <div>
                      <Label>Faculty Name</Label>
                      <Input value={facultyName} onChange={(e) => setFacultyName(e.target.value)} placeholder="Optional" />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <Label>Attended</Label>
                        <Input type="number" min="0" value={attendedClasses} onChange={(e) => setAttendedClasses(e.target.value)} />
                      </div>
                      <div>
                        <Label>Total</Label>
                        <Input type="number" min="0" value={totalClasses} onChange={(e) => setTotalClasses(e.target.value)} />
                      </div>
                      <div>
                        <Label>Target %</Label>
                        <Input type="number" min="50" max="95" value={targetPercent} onChange={(e) => setTargetPercent(e.target.value)} />
                      </div>
                    </div>
                    <Button type="submit" className="w-full">Save Subject</Button>
                  </form>
                </CardContent>
              </Card>
            )}

            <div className={cn(isStaff ? 'lg:col-span-8' : 'grid sm:grid-cols-2 gap-3.5', isStaff && 'space-y-3')}>
              {loading ? (
                <Card className="glass-box sm:col-span-2"><CardContent className="p-6 text-sm text-center">Loading...</CardContent></Card>
              ) : courses.length === 0 ? (
                <Card className="glass-box sm:col-span-2">
                  <CardContent className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
                    {isStaff
                      ? 'No attendance records yet. Upload an attendance CSV above.'
                      : 'No attendance uploaded by your department yet.'}
                  </CardContent>
                </Card>
              ) : (
                courses.map((c) => {
                  const safe = c.percentage >= c.target_percent;
                  return (
                    <motion.div key={c.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                      <Card className="glass-box-hover h-full">
                        <CardContent className="p-4 flex flex-col justify-between gap-3 h-full">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-primary/15 text-primary dark:bg-white/15 dark:text-white">
                                {c.course_code}
                              </span>
                              <h3 className="font-semibold text-base mt-1 truncate">{c.course_name}</h3>
                              <p className="text-xs text-slate-500">
                                {c.attended_classes}/{c.total_classes} classes {c.faculty_name ? `• ${c.faculty_name}` : ''}
                              </p>
                            </div>
                            <p className={cn('text-2xl font-bold shrink-0', safe ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
                              {c.percentage}%
                            </p>
                          </div>

                          <div className="h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-white/10 overflow-hidden">
                            <div
                              className={cn('h-full rounded-full', safe ? 'bg-emerald-500' : 'bg-rose-500')}
                              style={{ width: `${Math.min(100, c.percentage)}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-xl',
                                safe
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              )}
                            >
                              {safe ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                              {c.health_message}
                            </span>

                            {isStaff && (
                              <div className="flex items-center gap-1 shrink-0">
                                <Button type="button" size="sm" variant="outline" onClick={() => handleMark(c.id, 'present')} className="h-7 px-2 text-xs text-emerald-700 dark:text-emerald-300">
                                  +P
                                </Button>
                                <Button type="button" size="sm" variant="outline" onClick={() => handleMark(c.id, 'absent')} className="h-7 px-2 text-xs text-rose-700 dark:text-rose-300">
                                  +A
                                </Button>
                                <Button type="button" size="icon" variant="ghost" onClick={() => handleDeleteCourse(c.id)} className="h-7 w-7">
                                  <Trash2 className="h-3.5 w-3.5 text-slate-500 hover:text-rose-500" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {isStaff && (
            <Card className="glass-box">
              <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <BellRing className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Faculty / Department: Upload Timetable CSV</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Students automatically receive 10-minute room alerts before each class.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    className="w-52 h-8 text-xs"
                    placeholder="Student email (optional)"
                    value={targetStudentEmail}
                    onChange={(e) => setTargetStudentEmail(e.target.value)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadSampleCsv(
                        'my_timetable_sample.csv',
                        'day,start_time,end_time,course_code,course_name,room_number,faculty_name\nMonday,09:00,10:00,CSE-301,Algorithms,A-101,Dr. Ritu Sharma\n'
                      )
                    }
                    className="gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" /> Sample
                  </Button>
                  <Button type="button" size="sm" onClick={() => ttCsvRef.current?.click()} className="gap-1.5">
                    <Upload className="h-3.5 w-3.5" /> Upload CSV
                  </Button>
                  <input ref={ttCsvRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleTimetableCsv} />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Clean Day Filter Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((d, idx) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDay(idx)}
                className={cn(
                  'px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all',
                  selectedDay === idx
                    ? 'bg-primary text-white shadow'
                    : 'glass-subtle text-slate-700 dark:text-slate-300 hover:bg-white/80'
                )}
              >
                {d.slice(0, 3)}
              </button>
            ))}
          </div>

          <div className={cn('grid gap-5', isStaff ? 'lg:grid-cols-12' : 'grid-cols-1')}>
            {isStaff && (
              <Card className="glass-box lg:col-span-4 h-fit">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-[#5C162E] dark:text-[#F2C6D2]" /> Add Lecture
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleAddSlot} className="space-y-3">
                    <div>
                      <Label>Day</Label>
                      <Select value={dayOfWeek} onChange={(e) => setDayOfWeek(e.target.value)}>
                        {DAYS.map((d, i) => (
                          <option key={d} value={String(i)}>{d}</option>
                        ))}
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label>Start</Label>
                        <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
                      </div>
                      <div>
                        <Label>End</Label>
                        <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label>Code</Label>
                        <Input value={ttCode} onChange={(e) => setTtCode(e.target.value)} placeholder="CSE-301" required />
                      </div>
                      <div>
                        <Label>Room</Label>
                        <Input value={ttRoom} onChange={(e) => setTtRoom(e.target.value)} placeholder="A-101" />
                      </div>
                    </div>
                    <div>
                      <Label>Course Name</Label>
                      <Input value={ttName} onChange={(e) => setTtName(e.target.value)} placeholder="Algorithms" required />
                    </div>
                    <div>
                      <Label>Faculty</Label>
                      <Input value={ttFaculty} onChange={(e) => setTtFaculty(e.target.value)} placeholder="Optional" />
                    </div>
                    <Button type="submit" className="w-full">Add Lecture</Button>
                  </form>
                </CardContent>
              </Card>
            )}

            <div className={cn(isStaff ? 'lg:col-span-8 space-y-3' : 'grid sm:grid-cols-2 gap-3')}>
              {daySlots.length === 0 ? (
                <Card className="glass-box sm:col-span-2">
                  <CardContent className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
                    No classes scheduled for {DAYS[selectedDay]}.
                  </CardContent>
                </Card>
              ) : (
                daySlots.map((s) => (
                  <Card key={s.id} className="glass-box-hover">
                    <CardContent className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-primary text-white">
                            {s.start_time_str} – {s.end_time_str}
                          </span>
                          {s.room_number && (
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              Room {s.room_number}
                            </span>
                          )}
                        </div>
                        <p className="font-semibold mt-1.5 truncate">{s.course_code} · {s.course_name}</p>
                        {s.faculty_name && <p className="text-xs text-slate-500">{s.faculty_name}</p>}
                      </div>
                      {isStaff && (
                        <Button type="button" size="icon" variant="ghost" onClick={() => handleDeleteSlot(s.id)}>
                          <Trash2 className="h-4 w-4 text-slate-500 hover:text-rose-500" />
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      <StudentQRScannerModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onSuccess={loadAll}
      />
    </div>
  );
}
