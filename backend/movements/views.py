from datetime import timedelta
from pathlib import Path

from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, Max, Q
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from PIL import Image, UnidentifiedImageError
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from users.models import User
from users.permissions import IsStudent, IsSuperAdminOrDeptAdmin
from users.push import send_web_push_to_user
from .models import MovementAuditLog, MovementNotification, MovementRequest, MovementVisitRecord
from .serializers import (
    MovementCreateSerializer,
    MovementNotificationSerializer,
    MovementRequestSerializer,
)

ALLOWED_PHOTO_EXTS = {'.jpg', '.jpeg', '.png', '.webp'}
MAX_PHOTO_BYTES = 5 * 1024 * 1024


def _scoped_movement_queryset(user):
    qs = MovementRequest.objects.select_related(
        'student',
        'current_lecturer',
        'requested_faculty',
        'destination_department',
        'faculty_decision_by',
        'lecturer_decision_by',
        'arrival_verified_by',
        'return_confirmed_by',
        'visit_record',
    ).prefetch_related('audit_logs__actor')

    if user.role == User.Role.STUDENT:
        return qs.filter(student=user)
    if user.role == User.Role.DEPT_ADMIN:
        q = Q(requested_faculty=user) | Q(current_lecturer=user)
        if user.department_id:
            q |= Q(destination_department_id=user.department_id)
        return qs.filter(q).distinct()
    if user.role == User.Role.SUPER_ADMIN:
        return qs
    return qs.none()


def _log_and_notify(movement, actor, action, note, recipients_messages):
    MovementAuditLog.objects.create(
        movement=movement,
        actor=actor,
        action=action,
        note=note or '',
    )
    for recipient, title, msg in recipients_messages:
        if recipient:
            MovementNotification.objects.create(
                recipient=recipient,
                movement=movement,
                actor=actor,
                title=title,
                message=msg,
            )
            target_url = '/student/movement' if recipient.role == User.Role.STUDENT else '/admin/movements'
            send_web_push_to_user(
                recipient.id,
                title=title,
                body=msg,
                url=target_url,
                tag=f'mov-{movement.id}',
            )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def faculty_options(request):
    """List active faculty/staff members for student movement dropdowns."""
    cache_key = 'movements:faculty_options:v1'
    data = cache.get(cache_key)
    if data is None:
        staff = (
            User.objects.filter(
                is_active=True,
                role__in=[User.Role.DEPT_ADMIN, User.Role.SUPER_ADMIN],
            )
            .select_related('department')
            .order_by('full_name')
        )
        data = [
            {
                'id': u.id,
                'full_name': u.full_name,
                'email': u.email,
                'role': u.role,
                'department': u.department_id,
                'department_name': u.department.name if u.department else 'General / Administration',
            }
            for u in staff
        ]
        cache.set(cache_key, data, timeout=300)
    return Response(data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def movement_list(request):
    """List movement requests scoped to the authenticated user's role, with filters."""
    qs = _scoped_movement_queryset(request.user)

    status_param = (request.query_params.get('status') or '').strip()
    if status_param:
        qs = qs.filter(status=status_param)

    dept_param = (request.query_params.get('department') or '').strip()
    if dept_param:
        qs = qs.filter(destination_department_id=dept_param)

    date_param = (request.query_params.get('date') or '').strip()
    if date_param:
        qs = qs.filter(created_at__date=date_param)

    search = (request.query_params.get('search') or '').strip()
    if search:
        qs = qs.filter(
            Q(request_id__icontains=search)
            | Q(student__full_name__icontains=search)
            | Q(student_roll_number__icontains=search)
            | Q(destination_location__icontains=search)
        )

    overdue_only = (request.query_params.get('overdue') or '').lower() == 'true'
    if overdue_only:
        now = timezone.now()
        qs = qs.filter(
            status__in=MovementRequest.OUT_OF_CLASS_STATUSES,
            pass_expires_at__lt=now,
        )

    not_returned = (request.query_params.get('not_returned') or '').lower() == 'true'
    if not_returned:
        qs = qs.filter(status__in=MovementRequest.OUT_OF_CLASS_STATUSES)

    serializer = MovementRequestSerializer(qs[:100], many=True)
    return Response({'results': serializer.data, 'count': qs.count()})


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsStudent])
def movement_create(request):
    """Student creates a new movement request; prevents duplicate open requests."""
    if MovementRequest.objects.filter(
        student=request.user,
        status__in=MovementRequest.ACTIVE_STATUSES,
    ).exists():
        return Response(
            {'detail': 'You already have an active movement request in progress.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    serializer = MovementCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    with transaction.atomic():
        movement = serializer.save(
            student=request.user,
            student_roll_number=(request.user.student_id or '').strip() or 'N/A',
            status=MovementRequest.Status.PENDING_FACULTY,
        )
        _log_and_notify(
            movement,
            actor=request.user,
            action='Movement request submitted',
            note=f'Requested visit to {movement.requested_faculty.full_name} ({movement.destination_location or "Campus"}).',
            recipients_messages=[
                (
                    movement.requested_faculty,
                    f'New Visit Request ({movement.request_id})',
                    f'{request.user.full_name} ({movement.student_roll_number}) requested to visit you. Reason: {movement.reason}',
                )
            ],
        )

    return Response(MovementRequestSerializer(movement).data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def faculty_decision(request, pk):
    """Step 1: Requested destination faculty approves or rejects the request."""
    movement = get_object_or_404(MovementRequest, pk=pk)

    if request.user.role != User.Role.SUPER_ADMIN and movement.requested_faculty_id != request.user.id:
        raise PermissionDenied('Only the requested faculty member can approve or reject this request.')

    if movement.status != MovementRequest.Status.PENDING_FACULTY:
        return Response(
            {'detail': 'This request is no longer awaiting requested faculty approval.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    decision = (request.data.get('decision') or '').strip().lower()
    note = (request.data.get('note') or '').strip()
    if decision not in ('approve', 'reject'):
        return Response({'detail': 'Decision must be "approve" or "reject".'}, status=status.HTTP_400_BAD_REQUEST)

    now = timezone.now()
    with transaction.atomic():
        movement.faculty_decision_by = request.user
        movement.faculty_decision_at = now
        movement.faculty_decision_note = note
        if decision == 'approve':
            movement.status = MovementRequest.Status.FACULTY_APPROVED
            movement.save(update_fields=[
                'status', 'faculty_decision_by', 'faculty_decision_at', 'faculty_decision_note', 'updated_at'
            ])
            _log_and_notify(
                movement,
                actor=request.user,
                action='Requested faculty approved',
                note=note or 'Approved by requested faculty; awaiting current lecturer release.',
                recipients_messages=[
                    (
                        movement.student,
                        f'Faculty Approved ({movement.request_id})',
                        f'{request.user.full_name} approved your visit request. Waiting for {movement.current_lecturer.full_name} to authorize your release.',
                    ),
                    (
                        movement.current_lecturer,
                        f'Release Authorization Needed ({movement.request_id})',
                        f'{movement.student.full_name} ({movement.student_roll_number}) was approved by {request.user.full_name} to leave class. Please authorize or deny release.',
                    ),
                ],
            )
        else:
            movement.status = MovementRequest.Status.FACULTY_REJECTED
            movement.save(update_fields=[
                'status', 'faculty_decision_by', 'faculty_decision_at', 'faculty_decision_note', 'updated_at'
            ])
            _log_and_notify(
                movement,
                actor=request.user,
                action='Requested faculty rejected',
                note=note or 'Request declined by requested faculty.',
                recipients_messages=[
                    (
                        movement.student,
                        f'Request Rejected ({movement.request_id})',
                        f'{request.user.full_name} declined your movement request.{f" Note: {note}" if note else ""}',
                    ),
                ],
            )

    return Response(MovementRequestSerializer(movement).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def lecturer_decision(request, pk):
    """Step 2: Current lecturer authorizes or denies student's release and issues a timed pass."""
    movement = get_object_or_404(MovementRequest, pk=pk)

    if request.user.role != User.Role.SUPER_ADMIN and movement.current_lecturer_id != request.user.id:
        raise PermissionDenied('Only the current lecturer can authorize or deny student release.')

    if movement.status != MovementRequest.Status.FACULTY_APPROVED:
        return Response(
            {'detail': 'Student release can only be authorized after requested faculty approval.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    decision = (request.data.get('decision') or '').strip().lower()
    note = (request.data.get('note') or '').strip()
    if decision not in ('authorize', 'deny'):
        return Response({'detail': 'Decision must be "authorize" or "deny".'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        duration_mins = int(request.data.get('pass_duration_minutes', 45))
    except (TypeError, ValueError):
        duration_mins = 45
    duration_mins = max(5, min(180, duration_mins))

    now = timezone.now()
    with transaction.atomic():
        movement.lecturer_decision_by = request.user
        movement.lecturer_decision_at = now
        movement.lecturer_decision_note = note
        if decision == 'authorize':
            movement.status = MovementRequest.Status.RELEASED
            movement.pass_code = MovementRequest.generate_pass_code()
            movement.pass_issued_at = now
            movement.pass_expires_at = now + timedelta(minutes=duration_mins)
            movement.save(update_fields=[
                'status', 'lecturer_decision_by', 'lecturer_decision_at', 'lecturer_decision_note',
                'pass_code', 'pass_issued_at', 'pass_expires_at', 'updated_at',
            ])
            _log_and_notify(
                movement,
                actor=request.user,
                action='Lecturer authorized release',
                note=f'Digital Pass {movement.pass_code} issued for {duration_mins} minutes.',
                recipients_messages=[
                    (
                        movement.student,
                        f'Digital Pass Issued ({movement.pass_code})',
                        f'{request.user.full_name} authorized your release. Your pass {movement.pass_code} is active for {duration_mins} minutes.',
                    ),
                ],
            )
        else:
            movement.status = MovementRequest.Status.RELEASE_DENIED
            movement.save(update_fields=[
                'status', 'lecturer_decision_by', 'lecturer_decision_at', 'lecturer_decision_note', 'updated_at'
            ])
            _log_and_notify(
                movement,
                actor=request.user,
                action='Lecturer denied release',
                note=note or 'Release denied by current lecturer.',
                recipients_messages=[
                    (
                        movement.student,
                        f'Release Denied ({movement.request_id})',
                        f'{request.user.full_name} denied your class release.{f" Note: {note}" if note else ""}',
                    ),
                ],
            )

    return Response(MovementRequestSerializer(movement).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsStudent])
@parser_classes([MultiPartParser, FormParser])
def submit_arrival_photo(request, pk):
    """Step 3: Released student submits live arrival photograph for destination verification."""
    movement = get_object_or_404(MovementRequest, pk=pk)

    if movement.student_id != request.user.id:
        raise PermissionDenied('You can only submit arrival photos for your own movement request.')

    if movement.status not in (MovementRequest.Status.RELEASED, MovementRequest.Status.ARRIVAL_REJECTED):
        return Response(
            {'detail': 'Arrival photo submission is only allowed after lecturer release authorization.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    photo = request.FILES.get('photo')
    if not photo:
        raise ValidationError({'photo': 'Please capture and attach an arrival photograph.'})

    ext = Path(photo.name or '').suffix.lower()
    if ext not in ALLOWED_PHOTO_EXTS:
        raise ValidationError({'photo': 'Only .jpg, .jpeg, .png, or .webp photographs are allowed.'})
    if photo.size > MAX_PHOTO_BYTES:
        raise ValidationError({'photo': 'Photograph exceeds the 5 MB size limit.'})

    try:
        photo.seek(0)
        img = Image.open(photo)
        img.verify()
        photo.seek(0)
    except (UnidentifiedImageError, OSError):
        raise ValidationError({'photo': 'Uploaded file is not a valid image.'})

    now = timezone.now()
    with transaction.atomic():
        movement.arrival_photo = photo
        movement.arrival_submitted_at = now
        movement.status = MovementRequest.Status.ARRIVED_PENDING
        movement.save(update_fields=['arrival_photo', 'arrival_submitted_at', 'status', 'updated_at'])
        _log_and_notify(
            movement,
            actor=request.user,
            action='Arrival photo submitted',
            note='Student uploaded arrival photograph at destination.',
            recipients_messages=[
                (
                    movement.requested_faculty,
                    f'Student Arrived ({movement.request_id})',
                    f'{request.user.full_name} ({movement.student_roll_number}) submitted an arrival photo. Please verify or reject arrival.',
                ),
            ],
        )

    return Response(MovementRequestSerializer(movement).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_arrival_photo(request, pk):
    """Restricted access endpoint to view a movement's arrival photograph."""
    movement = get_object_or_404(MovementRequest, pk=pk)
    user = request.user
    allowed = (
        user.id == movement.student_id
        or user.id == movement.requested_faculty_id
        or user.id == movement.current_lecturer_id
        or user.role == User.Role.SUPER_ADMIN
    )
    if not allowed:
        raise PermissionDenied('You do not have permission to view this arrival photograph.')
    if not movement.arrival_photo:
        raise Http404('No arrival photograph uploaded.')
    return FileResponse(movement.arrival_photo.open('rb'), content_type='image/jpeg')


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def verify_arrival(request, pk):
    """Step 3b: Only designated destination faculty (or Super Admin) verifies or rejects arrival."""
    movement = get_object_or_404(MovementRequest, pk=pk)

    if request.user.role != User.Role.SUPER_ADMIN and movement.requested_faculty_id != request.user.id:
        raise PermissionDenied('Only the designated destination faculty can verify this arrival.')

    if movement.status != MovementRequest.Status.ARRIVED_PENDING:
        return Response(
            {'detail': 'Arrival verification is only available when arrival photo is awaiting review.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    decision = (request.data.get('decision') or '').strip().lower()
    note = (request.data.get('note') or '').strip()
    if decision not in ('verify', 'reject'):
        return Response({'detail': 'Decision must be "verify" or "reject".'}, status=status.HTTP_400_BAD_REQUEST)

    now = timezone.now()
    with transaction.atomic():
        movement.arrival_verified_by = request.user
        movement.arrival_verified_at = now
        movement.arrival_verification_note = note
        if decision == 'verify':
            movement.status = MovementRequest.Status.ARRIVAL_VERIFIED
            visit_status = MovementVisitRecord.VerificationStatus.VERIFIED
            action_label = 'Arrival verified by destination faculty'
            notif_title = f'Arrival Verified ({movement.request_id})'
            notif_msg = f'{request.user.full_name} verified your arrival. Click RETURN TO CLASS when your work is complete.'
        else:
            movement.status = MovementRequest.Status.ARRIVAL_REJECTED
            visit_status = MovementVisitRecord.VerificationStatus.REJECTED
            action_label = 'Arrival rejected by destination faculty'
            notif_title = f'Arrival Photo Rejected ({movement.request_id})'
            notif_msg = f'{request.user.full_name} rejected your arrival photo. Please re-capture a clear photo.{f" Note: {note}" if note else ""}'

        movement.save(update_fields=[
            'status', 'arrival_verified_by', 'arrival_verified_at', 'arrival_verification_note', 'updated_at'
        ])

        MovementVisitRecord.objects.update_or_create(
            movement=movement,
            defaults={
                'student': movement.student,
                'verified_by': request.user,
                'department': movement.destination_department,
                'destination_location': movement.destination_location,
                'status': visit_status,
                'notes': note,
            },
        )

        _log_and_notify(
            movement,
            actor=request.user,
            action=action_label,
            note=note or action_label,
            recipients_messages=[(movement.student, notif_title, notif_msg)],
        )

    return Response(MovementRequestSerializer(movement).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsStudent])
def request_return(request, pk):
    """Step 4a: Student notifies original lecturer that they are returning to class."""
    movement = get_object_or_404(MovementRequest, pk=pk)

    if movement.student_id != request.user.id:
        raise PermissionDenied('You can only request return for your own movement.')

    if movement.status not in (
        MovementRequest.Status.RELEASED,
        MovementRequest.Status.ARRIVED_PENDING,
        MovementRequest.Status.ARRIVAL_VERIFIED,
        MovementRequest.Status.ARRIVAL_REJECTED,
    ):
        return Response(
            {'detail': 'Return to class can only be requested for an active released movement.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    now = timezone.now()
    with transaction.atomic():
        movement.status = MovementRequest.Status.RETURN_PENDING
        movement.return_requested_at = now
        movement.save(update_fields=['status', 'return_requested_at', 'updated_at'])
        _log_and_notify(
            movement,
            actor=request.user,
            action='Student requested return to class',
            note='Student clicked RETURN TO CLASS.',
            recipients_messages=[
                (
                    movement.current_lecturer,
                    f'Student Returning ({movement.request_id})',
                    f'{request.user.full_name} ({movement.student_roll_number}) clicked RETURN TO CLASS. Please confirm their return.',
                ),
            ],
        )

    return Response(MovementRequestSerializer(movement).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def confirm_return(request, pk):
    """Step 4b: Original lecturer or authorized replacement (Super Admin) confirms return."""
    movement = get_object_or_404(MovementRequest, pk=pk)

    if request.user.role != User.Role.SUPER_ADMIN and movement.current_lecturer_id != request.user.id:
        raise PermissionDenied('Only the original lecturer or an authorized Super Admin can confirm return.')

    if movement.status not in (
        MovementRequest.Status.RETURN_PENDING,
        MovementRequest.Status.RELEASED,
        MovementRequest.Status.ARRIVED_PENDING,
        MovementRequest.Status.ARRIVAL_VERIFIED,
        MovementRequest.Status.ARRIVAL_REJECTED,
    ):
        return Response(
            {'detail': 'This movement cannot be marked completed from its current status.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    note = (request.data.get('note') or '').strip()
    now = timezone.now()
    with transaction.atomic():
        movement.status = MovementRequest.Status.COMPLETED
        movement.return_confirmed_by = request.user
        movement.return_confirmed_at = now
        movement.return_note = note
        movement.save(update_fields=[
            'status', 'return_confirmed_by', 'return_confirmed_at', 'return_note', 'updated_at'
        ])
        _log_and_notify(
            movement,
            actor=request.user,
            action='Return to class confirmed',
            note=note or 'Movement marked as COMPLETED.',
            recipients_messages=[
                (
                    movement.student,
                    f'Movement Completed ({movement.request_id})',
                    f'{request.user.full_name} confirmed your return to class. Movement {movement.request_id} is now COMPLETED.',
                ),
            ],
        )

    return Response(MovementRequestSerializer(movement).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def movement_analytics(request):
    """Summary analytics for Admin & Faculty Movement Management dashboard."""
    qs = _scoped_movement_queryset(request.user)
    now = timezone.now()
    return Response({
        'total': qs.count(),
        'pending': qs.filter(status__in=[
            MovementRequest.Status.PENDING_FACULTY,
            MovementRequest.Status.FACULTY_APPROVED,
        ]).count(),
        'active_out': qs.filter(status__in=MovementRequest.OUT_OF_CLASS_STATUSES).count(),
        'overdue': qs.filter(
            status__in=MovementRequest.OUT_OF_CLASS_STATUSES,
            pass_expires_at__lt=now,
        ).count(),
        'rejected': qs.filter(status__in=[
            MovementRequest.Status.FACULTY_REJECTED,
            MovementRequest.Status.RELEASE_DENIED,
            MovementRequest.Status.ARRIVAL_REJECTED,
        ]).count(),
        'completed': qs.filter(status=MovementRequest.Status.COMPLETED).count(),
        'verified_visits': MovementVisitRecord.objects.filter(
            movement__in=qs,
            status=MovementVisitRecord.VerificationStatus.VERIFIED,
        ).count(),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def movement_notifications(request):
    """Return movement notifications addressed to the current user."""
    qs = MovementNotification.objects.filter(recipient=request.user).select_related('movement', 'actor')[:40]
    unread_count = MovementNotification.objects.filter(recipient=request.user, is_read=False).count()
    return Response({
        'results': MovementNotificationSerializer(qs, many=True).data,
        'unread_count': unread_count,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_notifications_read(request):
    """Mark all movement notifications for the current user as read."""
    MovementNotification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
    return Response({'status': 'ok'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def movement_sync_state(request):
    """Lightweight version fingerprint for real-time cross-device movement sync."""
    qs = _scoped_movement_queryset(request.user)
    agg = qs.aggregate(total=Count('id'), latest_update=Max('updated_at'))
    notif_agg = MovementNotification.objects.filter(recipient=request.user).aggregate(
        latest_notif=Max('id'),
        unread=Count('id', filter=Q(is_read=False)),
    )
    latest_ts = agg['latest_update'].isoformat() if agg['latest_update'] else '0'
    return Response({
        'version': f"{agg['total'] or 0}:{latest_ts}:{notif_agg['latest_notif'] or 0}",
        'unread_notifications': notif_agg['unread'] or 0,
    })
