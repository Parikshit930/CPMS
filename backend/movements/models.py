import secrets
import uuid
from pathlib import Path
from django.conf import settings
from django.db import models
from django.utils import timezone
from users.models import Department


def movement_arrival_upload_path(instance, filename):
    ext = Path(filename or '').suffix.lower() or '.jpg'
    now = timezone.now()
    return f"movement_arrivals/{now:%Y/%m}/{uuid.uuid4().hex}{ext}"


class MovementRequest(models.Model):
    class Status(models.TextChoices):
        PENDING_FACULTY = 'pending_faculty', 'Pending Requested Faculty'
        FACULTY_APPROVED = 'faculty_approved', 'Faculty Approved (Awaiting Lecturer)'
        FACULTY_REJECTED = 'faculty_rejected', 'Rejected by Faculty'
        RELEASED = 'released', 'Released (Active Pass)'
        RELEASE_DENIED = 'release_denied', 'Release Denied by Lecturer'
        ARRIVED_PENDING = 'arrived_pending', 'Arrived (Awaiting Verification)'
        ARRIVAL_VERIFIED = 'arrival_verified', 'Arrival Verified'
        ARRIVAL_REJECTED = 'arrival_rejected', 'Arrival Rejected'
        RETURN_PENDING = 'return_pending', 'Return Requested (Awaiting Lecturer)'
        COMPLETED = 'completed', 'Completed'
        CANCELLED = 'cancelled', 'Cancelled'

    ACTIVE_STATUSES = (
        Status.PENDING_FACULTY,
        Status.FACULTY_APPROVED,
        Status.RELEASED,
        Status.ARRIVED_PENDING,
        Status.ARRIVAL_VERIFIED,
        Status.ARRIVAL_REJECTED,
        Status.RETURN_PENDING,
    )

    OUT_OF_CLASS_STATUSES = (
        Status.RELEASED,
        Status.ARRIVED_PENDING,
        Status.ARRIVAL_VERIFIED,
        Status.ARRIVAL_REJECTED,
        Status.RETURN_PENDING,
    )

    request_id = models.CharField(max_length=30, unique=True, editable=False, blank=True)
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='movement_requests',
    )
    student_roll_number = models.CharField(max_length=50, blank=True, default='')

    current_lecturer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='lecturer_release_requests',
    )
    requested_faculty = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='faculty_visit_requests',
    )
    destination_department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='movement_requests',
    )
    destination_location = models.CharField(max_length=200, blank=True, default='')
    reason = models.TextField()
    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.PENDING_FACULTY,
    )

    # Step 1: Requested faculty approval
    faculty_decision_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='faculty_decided_movements',
    )
    faculty_decision_at = models.DateTimeField(null=True, blank=True)
    faculty_decision_note = models.TextField(blank=True, default='')

    # Step 2: Current lecturer release authorization & digital pass
    lecturer_decision_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='lecturer_decided_movements',
    )
    lecturer_decision_at = models.DateTimeField(null=True, blank=True)
    lecturer_decision_note = models.TextField(blank=True, default='')
    pass_code = models.CharField(max_length=32, unique=True, null=True, blank=True)
    pass_issued_at = models.DateTimeField(null=True, blank=True)
    pass_expires_at = models.DateTimeField(null=True, blank=True)

    # Step 3: Arrival photo & destination faculty verification
    arrival_photo = models.ImageField(
        upload_to=movement_arrival_upload_path,
        null=True,
        blank=True,
    )
    arrival_submitted_at = models.DateTimeField(null=True, blank=True)
    arrival_verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='arrival_verified_movements',
    )
    arrival_verified_at = models.DateTimeField(null=True, blank=True)
    arrival_verification_note = models.TextField(blank=True, default='')

    # Step 4: Return to class & confirmation
    return_requested_at = models.DateTimeField(null=True, blank=True)
    return_confirmed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='return_confirmed_movements',
    )
    return_confirmed_at = models.DateTimeField(null=True, blank=True)
    return_note = models.TextField(blank=True, default='')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', '-created_at']),
            models.Index(fields=['student', '-created_at']),
            models.Index(fields=['requested_faculty', 'status']),
            models.Index(fields=['current_lecturer', 'status']),
            models.Index(fields=['status', 'pass_expires_at']),
            models.Index(fields=['destination_department', '-created_at']),
        ]

    def save(self, *args, **kwargs):
        if not self.student_roll_number and self.student_id:
            self.student_roll_number = (self.student.student_id or '').strip()
        if not self.request_id:
            year = timezone.now().year
            prefix = f'MOV-{year}-'
            last = (
                MovementRequest.objects.filter(request_id__startswith=prefix)
                .order_by('-id')
                .first()
            )
            seq = 1
            if last and last.request_id:
                try:
                    seq = int(last.request_id.split('-')[-1]) + 1
                except (ValueError, IndexError):
                    seq = (MovementRequest.objects.count() or 0) + 1
            self.request_id = f'{prefix}{seq:04d}'
        super().save(*args, **kwargs)

    @staticmethod
    def generate_pass_code() -> str:
        return f'PASS-{secrets.token_hex(4).upper()}'

    @property
    def is_overdue(self) -> bool:
        if self.status not in self.OUT_OF_CLASS_STATUSES:
            return False
        if not self.pass_expires_at:
            return False
        return timezone.now() > self.pass_expires_at

    def __str__(self):
        return f'{self.request_id} - {self.student.full_name} ({self.status})'


class MovementVisitRecord(models.Model):
    """Separate verified destination visit record; never modifies official class attendance."""

    class VerificationStatus(models.TextChoices):
        VERIFIED = 'verified', 'Verified'
        REJECTED = 'rejected', 'Rejected'

    movement = models.OneToOneField(
        MovementRequest,
        on_delete=models.CASCADE,
        related_name='visit_record',
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='movement_visit_records',
    )
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='faculty_verified_visits',
    )
    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    destination_location = models.CharField(max_length=200, blank=True, default='')
    status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.VERIFIED,
    )
    verified_at = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['-verified_at']

    def __str__(self):
        return f'{self.movement.request_id} ({self.status})'


class MovementAuditLog(models.Model):
    """Immutable audit trail for every movement state transition."""

    movement = models.ForeignKey(
        MovementRequest,
        on_delete=models.CASCADE,
        related_name='audit_logs',
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    action = models.CharField(max_length=120)
    note = models.TextField(blank=True, default='')
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f'{self.movement.request_id}: {self.action}'


class MovementNotification(models.Model):
    """Targeted notifications for student, requested faculty, and current lecturer."""

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='movement_notifications',
    )
    movement = models.ForeignKey(
        MovementRequest,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='sent_movement_notifications',
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['recipient', 'is_read', '-created_at']),
        ]

    def __str__(self):
        return f'To {self.recipient.email}: {self.title}'
