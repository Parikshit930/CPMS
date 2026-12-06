import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Bell,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { departmentsApi, movementsApi } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { StaggerGrid, StaggerItem, AnimatedNumber } from '../../components/ui/motion';
import { notifyMovementSync, useMovementLiveSync } from '../../hooks/useMovementLiveSync';
import {
  MOVEMENT_STATUS_LABELS,
  type MovementItem,
  type MovementNotificationItem,
} from '../../types/movement';

type Analytics = {
  total: number;
  pending: number;
  active_out: number;
  overdue: number;
  rejected: number;
  completed: number;
  verified_visits: number;
};

function SecureArrivalPhoto({ movementId, alt }: { movementId: number; alt: string }) {
  const [src, setSrc] = useState<string>('');
  useEffect(() => {
    let url = '';
    let active = true;
    movementsApi
      .fetchArrivalPhotoBlob(movementId)
      .then(({ data }) => {
        if (!active) return;
        url = URL.createObjectURL(data as Blob);
        setSrc(url);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [movementId]);

  if (!src) {
    return (
      <div className="h-36 w-full rounded-xl bg-black/10 dark:bg-white/10 flex items-center justify-center text-xs text-[#6E6266] dark:text-[#C4B2B8]">
        Loading photo...
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className="h-44 w-full rounded-xl object-cover border border-white/40 dark:border-white/15"
    />
  );
}

export default function MovementManagement() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [movements, setMovements] = useState<MovementItem[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [notifications, setNotifications] = useState<MovementNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [notReturnedOnly, setNotReturnedOnly] = useState(false);

  // Action states
  const [busyId, setBusyId] = useState<number | null>(null);
  const [passMins, setPassMins] = useState<number>(45);
  const [selectedMovement, setSelectedMovement] = useState<MovementItem | null>(null);

  const fetchAll = useCallback((silent = false) => {
    const params: Record<string, string> = {};
    if (search.trim()) params.search = search.trim();
    if (statusFilter) params.status = statusFilter;
    if (deptFilter) params.department = deptFilter;
    if (dateFilter) params.date = dateFilter;
    if (notReturnedOnly) params.not_returned = 'true';

    Promise.all([
      movementsApi.list(params),
      movementsApi.analytics(),
      movementsApi.notifications(),
    ])
      .then(([listRes, statsRes, notifRes]) => {
        setMovements(listRes.data?.results || []);
        setAnalytics(statsRes.data || null);
        setNotifications(notifRes.data?.results || []);
        setUnreadCount(notifRes.data?.unread_count || 0);
      })
      .catch(() => {
        if (!silent) setMovements([]);
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, [search, statusFilter, deptFilter, dateFilter, notReturnedOnly]);

  useEffect(() => {
    const timer = setTimeout(() => fetchAll(false), 200);
    return () => clearTimeout(timer);
  }, [fetchAll]);

  useEffect(() => {
    departmentsApi
      .list()
      .then(({ data }) => setDepartments(Array.isArray(data) ? data : data?.results || []))
      .catch(() => {});
  }, []);

  useMovementLiveSync(() => fetchAll(true));

  const runAction = async (id: number, fn: () => Promise<unknown>, successMsg: string) => {
    setBusyId(id);
    try {
      await fn();
      addToast(successMsg, 'success');
      notifyMovementSync();
      fetchAll(true);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Action failed.';
      addToast(String(msg), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const isSuper = user?.role === 'super_admin';
  const canActAsFaculty = (m: MovementItem) => isSuper || m.requested_faculty === user?.id;
  const canActAsLecturer = (m: MovementItem) => isSuper || m.current_lecturer === user?.id;

  const pendingFacultyQueue = movements.filter(
    (m) => m.status === 'pending_faculty' && canActAsFaculty(m)
  );
  const pendingReleaseQueue = movements.filter(
    (m) => m.status === 'faculty_approved' && canActAsLecturer(m)
  );
  const arrivalVerifyQueue = movements.filter(
    (m) => m.status === 'arrived_pending' && canActAsFaculty(m)
  );
  const returnQueue = movements.filter(
    (m) =>
      (m.status === 'return_pending' ||
        m.status === 'arrival_verified' ||
        m.status === 'released' ||
        m.status === 'arrived_pending') &&
      canActAsLecturer(m)
  );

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
            Faculty &amp; Admin Control
          </p>
          <h1 className="font-headline text-2xl sm:text-3xl font-semibold text-[#1F1A1C] dark:text-[#F7F2F0]">
            Student Movement Management
          </h1>
          <p className="text-sm text-[#6E6266] dark:text-[#C4B2B8] mt-1">
            Approve visits, authorize lecture exits, verify arrival photographs, and confirm student returns
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => fetchAll(true)} className="gap-2">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {/* Analytics Cards */}
      <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <StaggerItem hoverLift>
          <Card className="border-0 bg-gradient-to-br from-[#5C162E] via-[#751C3A] to-[#8C2345] text-white">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-white/85">Total Requests</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold"><AnimatedNumber value={analytics?.total ?? 0} /></p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#6E6266] dark:text-[#C4B2B8]">Pending Approvals</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold"><AnimatedNumber value={analytics?.pending ?? 0} /></p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#6E6266] dark:text-[#C4B2B8]">Active / Out</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-[#6C8AE4]"><AnimatedNumber value={analytics?.active_out ?? 0} /></p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-xs font-medium text-[#6E6266] dark:text-[#C4B2B8]">Overdue</CardTitle>
              <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-rose-600 dark:text-rose-400">
                <AnimatedNumber value={analytics?.overdue ?? 0} />
              </p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#6E6266] dark:text-[#C4B2B8]">Verified Visits</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-[#10B981]"><AnimatedNumber value={analytics?.verified_visits ?? 0} /></p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem hoverLift>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#6E6266] dark:text-[#C4B2B8]">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold"><AnimatedNumber value={analytics?.completed ?? 0} /></p>
            </CardContent>
          </Card>
        </StaggerItem>
      </StaggerGrid>

      {/* Arrival Verification Section (Destination Faculty) */}
      {arrivalVerifyQueue.length > 0 && (
        <Card className="border-[#10B981]/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Camera className="h-5 w-5 text-[#10B981]" />
              Arrival Verification ({arrivalVerifyQueue.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {arrivalVerifyQueue.map((m) => (
              <div key={m.id} className="glass-subtle p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{m.student_name}</p>
                    <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                      Roll No: {m.student_roll_number || 'N/A'} · {m.request_id}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium px-2 py-1 rounded-full bg-[#10B981]/20 text-[#065F46] dark:text-[#6EE7B7]">
                    Arrived {m.arrival_submitted_at ? new Date(m.arrival_submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                </div>
                {m.has_arrival_photo && (
                  <SecureArrivalPhoto movementId={m.id} alt={`Arrival of ${m.student_name}`} />
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={busyId === m.id}
                    onClick={() =>
                      runAction(
                        m.id,
                        () => movementsApi.verifyArrival(m.id, { decision: 'verify' }),
                        'Arrival verified and logged!'
                      )
                    }
                    className="gap-1.5 bg-[#10B981] hover:bg-[#059669] text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> VERIFY ARRIVAL
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === m.id}
                    onClick={() =>
                      runAction(
                        m.id,
                        () => movementsApi.verifyArrival(m.id, { decision: 'reject', note: 'Photo unclear' }),
                        'Arrival rejected. Student notified to retake photo.'
                      )
                    }
                    className="gap-1.5 text-rose-600"
                  >
                    <XCircle className="h-3.5 w-3.5" /> REJECT ARRIVAL
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Faculty Approvals & Lecturer Release Queues */}
      {(pendingFacultyQueue.length > 0 || pendingReleaseQueue.length > 0 || returnQueue.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {pendingFacultyQueue.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <UserCheck className="h-5 w-5 text-[#8C2345] dark:text-[#E5A952]" />
                  Incoming Visit Approvals ({pendingFacultyQueue.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {pendingFacultyQueue.map((m) => (
                  <div key={m.id} className="glass-subtle p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">{m.student_name} ({m.student_roll_number})</p>
                      <span className="font-mono text-xs">{m.request_id}</span>
                    </div>
                    <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                      Lecturer: {m.current_lecturer_name} · Destination: {m.destination_location || m.destination_department_name}
                    </p>
                    <p className="text-sm">{m.reason}</p>
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        disabled={busyId === m.id}
                        onClick={() =>
                          runAction(
                            m.id,
                            () => movementsApi.facultyDecision(m.id, { decision: 'approve' }),
                            'Request approved. Current lecturer notified for release.'
                          )
                        }
                        className="bg-[#5C162E] hover:bg-[#8C2345] text-white"
                      >
                        APPROVE
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === m.id}
                        onClick={() =>
                          runAction(
                            m.id,
                            () => movementsApi.facultyDecision(m.id, { decision: 'reject' }),
                            'Request rejected.'
                          )
                        }
                      >
                        REJECT
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {pendingReleaseQueue.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ShieldCheck className="h-5 w-5 text-[#E5A952]" />
                  Release Authorizations ({pendingReleaseQueue.length})
                </CardTitle>
                <Select
                  value={String(passMins)}
                  onChange={(e) => setPassMins(Number(e.target.value))}
                  className="w-32 h-8 text-xs"
                >
                  <option value="15">15 min pass</option>
                  <option value="30">30 min pass</option>
                  <option value="45">45 min pass</option>
                  <option value="60">60 min pass</option>
                </Select>
              </CardHeader>
              <CardContent className="space-y-3">
                {pendingReleaseQueue.map((m) => (
                  <div key={m.id} className="glass-subtle p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">{m.student_name} ({m.student_roll_number})</p>
                      <span className="font-mono text-xs">{m.request_id}</span>
                    </div>
                    <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                      Approved by {m.requested_faculty_name} · {m.destination_location}
                    </p>
                    <p className="text-sm">{m.reason}</p>
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        disabled={busyId === m.id}
                        onClick={() =>
                          runAction(
                            m.id,
                            () =>
                              movementsApi.lecturerDecision(m.id, {
                                decision: 'authorize',
                                pass_duration_minutes: passMins,
                              }),
                            'Student release authorized and timed pass issued!'
                          )
                        }
                        className="bg-[#10B981] hover:bg-[#059669] text-white"
                      >
                        AUTHORIZE RELEASE
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === m.id}
                        onClick={() =>
                          runAction(
                            m.id,
                            () => movementsApi.lecturerDecision(m.id, { decision: 'deny' }),
                            'Release denied.'
                          )
                        }
                      >
                        DENY
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {returnQueue.length > 0 && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Clock className="h-5 w-5 text-[#6C8AE4]" />
                  Return to Class Confirmations ({returnQueue.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                {returnQueue.map((m) => (
                  <div key={m.id} className="glass-subtle p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {m.student_name} ({m.student_roll_number})
                        {m.is_overdue && (
                          <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            OVERDUE
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                        {m.request_id} · {MOVEMENT_STATUS_LABELS[m.status]}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={busyId === m.id}
                      onClick={() =>
                        runAction(
                          m.id,
                          () => movementsApi.confirmReturn(m.id),
                          'Student return confirmed and movement completed!'
                        )
                      }
                    >
                      Confirm Return
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Movement Notifications */}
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
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await movementsApi.markNotificationsRead();
                setUnreadCount(0);
                setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
              }}
            >
              Mark all read
            </Button>
          )}
        </CardHeader>
        <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-64 overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="text-sm text-[#6E6266] dark:text-[#C4B2B8]">No movement notifications yet.</p>
          ) : (
            notifications.slice(0, 9).map((n) => (
              <div key={n.id} className="glass-subtle p-3 text-xs space-y-1">
                <p className="font-semibold">{n.title}</p>
                <p className="text-[#6E6266] dark:text-[#C4B2B8]">{n.message}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Admin Filters & All Movement Records */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ArrowRightLeft className="h-5 w-5 text-[#5C162E] dark:text-[#DFC1B7]" />
            All Movement Records &amp; Audit History
          </CardTitle>
          <div className="grid gap-3 pt-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#6E6266]" />
              <Input
                placeholder="Student, Roll No, or ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              {Object.entries(MOVEMENT_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
            <Select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
            <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
            <Button
              type="button"
              variant={notReturnedOnly ? 'default' : 'outline'}
              onClick={() => setNotReturnedOnly((v) => !v)}
              className="gap-2"
            >
              <AlertTriangle className="h-4 w-4" />
              Not Returned Only
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {movements.length === 0 ? (
            <p className="text-sm text-[#6E6266] dark:text-[#C4B2B8] py-4 text-center">
              No movement records match the selected filters.
            </p>
          ) : (
            movements.map((m) => (
              <div
                key={m.id}
                className="glass-subtle p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold">{m.request_id}</span>
                    {m.pass_code && (
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-white/40 dark:bg-white/10">
                        {m.pass_code}
                      </span>
                    )}
                    <span className="rounded-full bg-[#5C162E]/15 dark:bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                      {MOVEMENT_STATUS_LABELS[m.status]}
                    </span>
                    {m.is_overdue && (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        OVERDUE
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-sm">
                    {m.student_name} ({m.student_roll_number || 'N/A'}) → {m.requested_faculty_name}
                  </p>
                  <p className="text-xs text-[#6E6266] dark:text-[#C4B2B8]">
                    Lecturer: {m.current_lecturer_name} · {m.destination_location || m.destination_department_name} ·{' '}
                    {new Date(m.created_at).toLocaleString()}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedMovement(m)}
                  className="gap-1.5"
                >
                  <Eye className="h-3.5 w-3.5" /> Details &amp; Audit
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Details & Audit Modal */}
      {selectedMovement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md p-4"
          onClick={() => setSelectedMovement(null)}
        >
          <div
            className="glass-box w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4 bg-white/85 dark:bg-[#231118]/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs font-bold text-[#8C2345] dark:text-[#E5A952]">
                  {selectedMovement.request_id}
                </p>
                <h2 className="text-xl font-bold">
                  {selectedMovement.student_name} ({selectedMovement.student_roll_number})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMovement(null)}
                className="rounded-full p-1.5 hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedMovement.has_arrival_photo && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold">
                  Arrival Photograph (Submitted:{' '}
                  {selectedMovement.arrival_submitted_at
                    ? new Date(selectedMovement.arrival_submitted_at).toLocaleString()
                    : '—'}
                  )
                </p>
                <SecureArrivalPhoto
                  movementId={selectedMovement.id}
                  alt={`Arrival proof for ${selectedMovement.request_id}`}
                />
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6266] dark:text-[#C4B2B8]">
                Faculty Approval &amp; Audit Trail
              </p>
              <div className="space-y-2">
                {selectedMovement.audit_logs.map((log) => (
                  <div key={log.id} className="glass-subtle p-3 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>{log.action}</span>
                      <span>{new Date(log.timestamp).toLocaleString()}</span>
                    </div>
                    <p className="text-[#6E6266] dark:text-[#C4B2B8] mt-0.5">
                      By {log.actor_name} {log.note ? `— ${log.note}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
