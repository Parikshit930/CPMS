export type MovementStatus =
  | 'pending_faculty'
  | 'faculty_approved'
  | 'faculty_rejected'
  | 'released'
  | 'release_denied'
  | 'arrived_pending'
  | 'arrival_verified'
  | 'arrival_rejected'
  | 'return_pending'
  | 'completed'
  | 'cancelled';

export interface MovementAuditLog {
  id: number;
  action: string;
  note: string;
  actor_name: string;
  timestamp: string;
}

export interface MovementVisitRecord {
  id: number;
  status: 'verified' | 'rejected';
  verified_by_name: string;
  department_name: string;
  destination_location: string;
  verified_at: string;
  notes: string;
}

export interface MovementItem {
  id: number;
  request_id: string;
  student: number;
  student_name: string;
  student_email: string;
  student_roll_number: string;
  current_lecturer: number;
  current_lecturer_name: string;
  requested_faculty: number;
  requested_faculty_name: string;
  destination_department: number | null;
  destination_department_name: string;
  destination_location: string;
  reason: string;
  status: MovementStatus;
  is_overdue: boolean;
  faculty_decision_by_name: string;
  faculty_decision_at: string | null;
  faculty_decision_note: string;
  lecturer_decision_by_name: string;
  lecturer_decision_at: string | null;
  lecturer_decision_note: string;
  pass_code: string | null;
  pass_issued_at: string | null;
  pass_expires_at: string | null;
  has_arrival_photo: boolean;
  arrival_photo_url: string;
  arrival_submitted_at: string | null;
  arrival_verified_by_name: string;
  arrival_verified_at: string | null;
  arrival_verification_note: string;
  return_requested_at: string | null;
  return_confirmed_by_name: string;
  return_confirmed_at: string | null;
  return_note: string;
  visit_record?: MovementVisitRecord | null;
  audit_logs: MovementAuditLog[];
  created_at: string;
  updated_at: string;
}

export interface MovementNotificationItem {
  id: number;
  movement: number;
  request_id: string;
  movement_status: MovementStatus;
  title: string;
  message: string;
  actor_name: string;
  is_read: boolean;
  created_at: string;
}

export interface FacultyOption {
  id: number;
  full_name: string;
  email: string;
  role: string;
  department: number | null;
  department_name: string;
}

export const MOVEMENT_STATUS_LABELS: Record<MovementStatus, string> = {
  pending_faculty: 'Awaiting Requested Faculty',
  faculty_approved: 'Awaiting Lecturer Release',
  faculty_rejected: 'Rejected by Faculty',
  released: 'Digital Pass Active',
  release_denied: 'Release Denied',
  arrived_pending: 'Arrival Photo Under Review',
  arrival_verified: 'Visit Verified',
  arrival_rejected: 'Arrival Photo Rejected',
  return_pending: 'Returning to Class',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
