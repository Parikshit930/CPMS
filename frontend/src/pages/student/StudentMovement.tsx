import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRightLeft,
  Bell,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { departmentsApi, movementsApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select } from '../../components/ui/select';
import { Textarea } from '../../components/ui/textarea';
import { StaggerGrid, StaggerItem, AnimatedNumber } from '../../components/ui/motion';
import { notifyMovementSync, useMovementLiveSync } from '../../hooks/useMovementLiveSync';
import {
  MOVEMENT_STATUS_LABELS,
  type FacultyOption,
  type MovementItem,
  type MovementNotificationItem,
} from '../../types/movement';

const ACTIVE_STATUSES = new Set([
  'pending_faculty',
  'faculty_approved',
  'released',
  'arrived_pending',
  'arrival_verified',
  'arrival_rejected',
  'return_pending',
]);

const TIMELINE_STEPS = [
  { key: 'requested', label: 'Requested' },
  { key: 'faculty', label: 'Faculty Approved' },
  { key: 'released', label: 'Lecturer Released' },
  { key: 'arrived', label: 'Arrival Photo' },
  { key: 'verified', label: 'Visit Verified' },
  { key: 'completed', label: 'Returned' },
];

function getStepIndex(status: MovementItem['status']): number {
  switch (status) {
    case 'pending_faculty':
      return 0;
    case 'faculty_approved':
      return 1;
    case 'released':
    case 'arrival_rejected':
      return 2;
    case 'arrived_pending':
      return 3;
    case 'arrival_verified':
    case 'return_pending':
      return 4;
    case 'completed':
      return 5;
    default:
      return 0;
  }
}

export default function StudentMovement() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [movements, setMovements] = useState<MovementItem[]>([]);
  const [notifications, setNotifications] = useState<MovementNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [facultyList, setFacultyList] = useState<FacultyOption[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Request Form
  const [currentLecturer, setCurrentLecturer] = useState('');
  const [requestedFaculty, setRequestedFaculty] = useState('');
  const [destDept, setDestDept] = useState('');
  const [destLocation, setDestLocation] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Arrival Camera & Photo Capture
  const [cameraOpen, setCameraOpen] = useState(false);
  const [streamActive, setStreamActive] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [returning, setReturning] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchAll = useCallback((silent = false) => {
    Promise.all([
      movementsApi.list(),
      movementsApi.notifications(),
    ])
      .then(([movRes, notifRes]) => {
        setMovements(movRes.data?.results || []);
        setNotifications(notifRes.data?.results || []);
        setUnreadCount(notifRes.data?.unread_count || 0);
      })
      .catch(() => {
        if (!silent) {
          setMovements([]);
          setNotifications([]);
        }
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchAll(false);
    movementsApi.facultyOptions().then(({ data }) => setFacultyList(Array.isArray(data) ? data : [])).catch(() => {});
    departmentsApi.list().then(({ data }) => setDepartments(Array.isArray(data) ? data : data?.results || [])).catch(() => {});
  }, [fetchAll]);

  useMovementLiveSync(() => fetchAll(true));

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setStreamActive(false);
  }, []);

  useEffect(() => () => stopCameraStream(), [stopCameraStream]);

  const startLiveCamera = async () => {
    setCameraOpen(true);
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setStreamActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setStreamActive(false);
    }
  };

  const captureFromVideo = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `arrival-${Date.now()}.jpg`, { type: 'image/jpeg' });
        setPhotoFile(file);
        setPhotoPreview(URL.createObjectURL(blob));
        stopCameraStream();
      },
      'image/jpeg',
      0.9
    );
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPhotoFile(f);
    setPhotoPreview(URL.createObjectURL(f));
    stopCameraStream();
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentLecturer || !requestedFaculty) {
      addToast('Please select both current lecturer and requested faculty.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await movementsApi.create({
        current_lecturer: Number(currentLecturer),
        requested_faculty: Number(requestedFaculty),
        destination_department: destDept ? Number(destDept) : null,
        destination_location: destLocation.trim(),
        reason: reason.trim(),
      });
      addToast('Movement request submitted to requested faculty.', 'success');
      setReason('');
      setDestLocation('');
      notifyMovementSync();
      fetchAll(true);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string; requested_faculty?: string[]; reason?: string[] } } })
          ?.response?.data?.detail ||
        (err as { response?: { data?: { requested_faculty?: string[] } } })?.response?.data?.requested_faculty?.[0] ||
        (err as { response?: { data?: { reason?: string[] } } })?.response?.data?.reason?.[0] ||
        'Could not submit movement request.';
      addToast(String(msg), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadArrival = async (movementId: number) => {
    if (!photoFile) {
      addToast('Please capture or select an arrival photograph first.', 'error');
      return;
    }
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('photo', photoFile);
      await movementsApi.submitArrival(movementId, fd);
      addToast('Arrival photograph submitted! Destination faculty notified.', 'success');
      setCameraOpen(false);
      setPhotoFile(null);
      setPhotoPreview('');
      notifyMovementSync();
      fetchAll(true);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string; photo?: string[] } } })?.response?.data?.detail ||
        (err as { response?: { data?: { photo?: string[] } } })?.response?.data?.photo?.[0] ||
        'Failed to upload arrival photograph.';
      addToast(String(msg), 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRequestReturn = async (movementId: number) => {
    setReturning(true);
    try {
      await movementsApi.requestReturn(movementId);
      addToast('Return notification sent to your original lecturer.', 'success');
      notifyMovementSync();
      fetchAll(true);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Could not send return request.';
      addToast(String(msg), 'error');
    } finally {
      setReturning(false);
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      await movementsApi.markNotificationsRead();
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Ignore
    }
  };

  const activeMovement = movements.find((m) => ACTIVE_STATUSES.has(m.status)) || null;
  const completedCount = movements.filter((m) => m.status === 'completed').length;
  const verifiedVisits = movements.filter((m) => m.visit_record?.status === 'verified').length;

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#5C162E] dark:border-[#DFC1B7] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/40 dark:border-white/15 pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#5C162E] dark:text-[#DFC1B7] mb-1">
            Smart Movement &amp; Verification
          </p>
          <h1 className="font-headline text-2xl sm:text-3xl font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">
            Student Movement Pass
          </h1>
          <p className="text-sm text-[#6E6266] dark:text-[#C4B2B8] mt-1">
            Request faculty-approved lecture exits, verify arrival with a live photo, and confirm return to class
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => fetchAll(true)} className="gap-2">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {/* Summary KPIs */}
      <StaggerGrid className="grid gap-4 sm:grid-cols-3">
        <StaggerItem hoverLift>
          <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-[#5C162E] via-[#751C3A] to-[#8C2345] text-white shadow-[0_16px_34px_-10px_rgba(92,22,46,0.45)]">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-white/85">Total Movements</CardTitle>
              <ArrowRightLeft className="h-4 w-4 text-[#F2C6D2]" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold"><AnimatedNumber value={movements.length} /></p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#6E6266] dark:text-[#C4B2B8]">Verified Visits</CardTitle>
              <ShieldCheck className="h-4 w-4 text-[#5BA88F]" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold"><AnimatedNumber value={verifiedVisits} /></p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-[#6E6266] dark:text-[#C4B2B8]">Completed Returns</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-[#6C8AE4]" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold"><AnimatedNumber value={completedCount} /></p>
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      {/* Active Movement Pass + Visual Progress Timeline */}
      {activeMovement ? (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="overflow-hidden border-white/60 dark:border-white/20">
            <div className="h-1.5 bg-gradient-to-r from-[#5C162E] via-[#8C2345] to-[#E5A952]" />
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-[#5C162E] text-white">
                    {activeMovement.request_id}
                  </span>
                  {activeMovement.pass_code && (
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-[#10B981]/20 text-[#065F46] dark:text-[#6EE7B7] border border-[#10B981]/40">
                      {activeMovement.pass_code}
                    </span>
                  )}
                  {activeMovement.is_overdue && (
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-600 text-white">
                      OVERDUE
                    </span>
                  )}
                </div>
                <CardTitle className="mt-2 text-xl">
                  {MOVEMENT_STATUS_LABELS[activeMovement.status]}
                </CardTitle>
              </div>
              {activeMovement.pass_expires_at && (
                <div className="glass-subtle px-3.5 py-2 text-xs flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#8C2345] dark:text-[#E5A952]" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#6E6266] dark:text-[#C4B2B8]">Pass Valid Until</p>
                    <p className="font-semibold">{new Date(activeMovement.pass_expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                </div>
              )}
            </CardHeader>

            <CardContent className="space-y-6">
              {/* Visual Progress Timeline */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {TIMELINE_STEPS.map((st, idx) => {
                  const currentIdx = getStepIndex(activeMovement.status);
                  const done = idx <= currentIdx;
                  return (
                    <div
                      key={st.key}
                      className={`rounded-xl border p-3 text-xs transition-all ${
                        done
                          ? 'bg-[#5C162E]/15 dark:bg-[#8C2345]/30 border-[#5C162E]/40 dark:border-[#F2C6D2]/40 font-semibold'
                          : 'bg-white/25 dark:bg-white/5 border-white/40 dark:border-white/10 opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                            done ? 'bg-[#5C162E] text-white' : 'bg-black/15 dark:bg-white/15'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="truncate">{st.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pass Details */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                <div className="glass-subtle p-3.5">
                  <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">Current Lecturer</p>
                  <p className="font-semibold mt-0.5">{activeMovement.current_lecturer_name}</p>
                </div>
                <div className="glass-subtle p-3.5">
                  <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">Requested Faculty</p>
                  <p className="font-semibold mt-0.5">{activeMovement.requested_faculty_name}</p>
                </div>
                <div className="glass-subtle p-3.5">
                  <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">Destination</p>
                  <p className="font-semibold mt-0.5 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#8C2345] dark:text-[#E5A952]" />
                    {activeMovement.destination_location || activeMovement.destination_department_name || 'Campus'}
                  </p>
                </div>
                <div className="glass-subtle p-3.5">
                  <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">Reason</p>
                  <p className="font-medium mt-0.5 line-clamp-2">{activeMovement.reason}</p>
                </div>
              </div>

              {/* Action Buttons: I HAVE ARRIVED & RETURN TO CLASS */}
              <div className="flex flex-wrap gap-3">
                {(activeMovement.status === 'released' || activeMovement.status === 'arrival_rejected') && (
                  <Button onClick={startLiveCamera} className="gap-2 bg-[#5C162E] hover:bg-[#8C2345] text-white">
                    <Camera className="h-4 w-4" />
                    {activeMovement.status === 'arrival_rejected' ? 'RE-SUBMIT ARRIVAL PHOTO' : 'I HAVE ARRIVED'}
                  </Button>
                )}

                {(['released', 'arrived_pending', 'arrival_verified', 'arrival_rejected'] as const).includes(
                  activeMovement.status as 'released' | 'arrived_pending' | 'arrival_verified' | 'arrival_rejected'
                ) && (
                  <Button
                    variant="outline"
                    onClick={() => handleRequestReturn(activeMovement.id)}
                    disabled={returning}
                    className="gap-2"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {returning ? 'Notifying Lecturer...' : 'RETURN TO CLASS'}
                  </Button>
                )}
              </div>

              {/* Camera Capture + Preview Panel */}
              {cameraOpen && (
                <div className="glass-subtle p-4 space-y-4 border border-[#5C162E]/30">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                      <Camera className="h-4 w-4 text-[#8C2345] dark:text-[#E5A952]" />
                      Live Arrival Photograph Capture
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setCameraOpen(false);
                        stopCameraStream();
                      }}
                      className="text-xs text-[#6E6266] hover:underline"
                    >
                      Close
                    </button>
                  </div>

                  {streamActive && !photoPreview && (
                    <div className="space-y-3">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full max-h-80 rounded-xl object-cover bg-black"
                      />
                      <Button type="button" onClick={captureFromVideo} className="gap-2">
                        <Camera className="h-4 w-4" /> Capture Photo
                      </Button>
                    </div>
                  )}

                  {photoPreview && (
                    <div className="space-y-3">
                      <img
                        src={photoPreview}
                        alt="Arrival preview"
                        className="w-full max-h-80 rounded-xl object-cover border border-white/40"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          onClick={() => handleUploadArrival(activeMovement.id)}
                          disabled={uploadingPhoto}
                          className="gap-2 bg-[#10B981] hover:bg-[#059669] text-white"
                        >
                          <Upload className="h-4 w-4" />
                          {uploadingPhoto ? 'Submitting...' : 'Submit Arrival Photo'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setPhotoFile(null);
                            setPhotoPreview('');
                            startLiveCamera();
                          }}
                        >
                          Retake
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/30 dark:border-white/10">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      capture="environment"
                      onChange={handleFilePicked}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="gap-2"
                    >
                      <Camera className="h-3.5 w-3.5" /> Use Device Camera / Photo Picker
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        /* Request Form */
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Navigation className="h-5 w-5 text-[#8C2345] dark:text-[#E5A952]" />
              New Digital Movement Request
            </CardTitle>
            <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
              Both the requested faculty and your current lecturer must approve before you can leave class.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRequest} className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Student Name</Label>
                <Input value={user?.full_name || ''} disabled className="mt-1 opacity-85" />
              </div>
              <div>
                <Label>Roll Number / Student ID</Label>
                <Input value={user?.student_id || 'Not set in profile'} disabled className="mt-1 opacity-85" />
              </div>
              <div>
                <Label htmlFor="current-lecturer">Current Lecturer (Ongoing Class)</Label>
                <Select
                  id="current-lecturer"
                  value={currentLecturer}
                  onChange={(e) => setCurrentLecturer(e.target.value)}
                  className="mt-1"
                  required
                >
                  <option value="">Select current lecturer</option>
                  {facultyList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.full_name} ({f.department_name})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="requested-faculty">Faculty Member to Visit</Label>
                <Select
                  id="requested-faculty"
                  value={requestedFaculty}
                  onChange={(e) => setRequestedFaculty(e.target.value)}
                  className="mt-1"
                  required
                >
                  <option value="">Select faculty member</option>
                  {facultyList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.full_name} ({f.department_name})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="dest-dept">Destination Department</Label>
                <Select
                  id="dest-dept"
                  value={destDept}
                  onChange={(e) => setDestDept(e.target.value)}
                  className="mt-1"
                >
                  <option value="">Select department (optional)</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="dest-loc">Destination Room / Office</Label>
                <Input
                  id="dest-loc"
                  placeholder="e.g. Block A, Room 204 / Dean Office"
                  value={destLocation}
                  onChange={(e) => setDestLocation(e.target.value)}
                  className="mt-1"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="move-reason">Reason for Leaving</Label>
                <Textarea
                  id="move-reason"
                  rows={3}
                  placeholder="Explain why the faculty member called you..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="mt-1"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#5C162E] hover:bg-[#8C2345] text-white"
                >
                  {submitting ? 'Submitting Request...' : 'Submit Movement Request'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Notifications & History Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bell className="h-4 w-4 text-[#8C2345] dark:text-[#E5A952]" />
              Movement Notifications
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#8C2345] px-2 py-0.5 text-[11px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </CardTitle>
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={handleMarkNotificationsRead}>
                Mark all read
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3 max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="text-sm text-[#6E6266] dark:text-[#C4B2B8]">No movement notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`glass-subtle p-3 text-sm ${
                    !n.is_read ? 'border-[#8C2345]/45 dark:border-[#E5A952]/45' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{n.title}</p>
                    <span className="text-[11px] text-[#6E6266] dark:text-[#C4B2B8]">
                      {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8] mt-1">{n.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Movement History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 max-h-80 overflow-y-auto">
            {movements.length === 0 ? (
              <p className="text-sm text-[#6E6266] dark:text-[#C4B2B8]">No movement requests submitted yet.</p>
            ) : (
              movements.map((m) => (
                <div key={m.id} className="glass-subtle p-3.5 text-sm space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold">{m.request_id}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/40 dark:bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold">
                      {m.status.includes('rejected') || m.status === 'release_denied' ? (
                        <XCircle className="h-3 w-3 text-rose-500" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3 text-[#10B981]" />
                      )}
                      {MOVEMENT_STATUS_LABELS[m.status]}
                    </span>
                  </div>
                  <p className="font-medium">
                    To {m.requested_faculty_name} · {m.destination_location || m.destination_department_name}
                  </p>
                  <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                    {new Date(m.created_at).toLocaleString()}
                    {m.visit_record?.status === 'verified' ? ' · Visit Verified' : ''}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
