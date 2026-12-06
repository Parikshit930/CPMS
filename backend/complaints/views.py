import csv
from datetime import timedelta
from pathlib import Path

from django.core.cache import cache
from django.db.models import Avg, Count, Max, Q
from django.db.models.functions import TruncDate
from django.http import FileResponse, Http404, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from users.permissions import IsStudent, IsSuperAdmin, IsSuperAdminOrDeptAdmin
from users.push import send_web_push_to_user
from .models import Category, Complaint, ComplaintAttachment, ComplaintTimeline, Feedback
from .permissions import ComplaintListPermission, ComplaintStudentPermission
from .serializers import (
    CategorySerializer,
    ComplaintCreateSerializer,
    ComplaintDetailSerializer,
    ComplaintListSerializer,
    ComplaintTimelineSerializer,
    ComplaintUpdateStatusSerializer,
    FeedbackSerializer,
    _apply_ml_predictions,
)

ALLOWED_UPLOAD_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.pdf', '.txt', '.doc', '.docx'}
IMAGE_UPLOAD_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}
MAX_UPLOAD_FILE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_UPLOAD_FILES = 5


def _validate_upload_file(uploaded_file):
    """Validate uploaded attachment size, filename, extension, and image integrity."""
    safe_name = Path(uploaded_file.name).name
    uploaded_file.name = safe_name
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_UPLOAD_EXTENSIONS:
        raise ValidationError({
            'attachments': (
                f'Unsupported file type "{ext}". Allowed: {", ".join(sorted(ALLOWED_UPLOAD_EXTENSIONS))}'
            )
        })
    if uploaded_file.size <= 0:
        raise ValidationError({'attachments': f'File "{safe_name}" is empty.'})
    if uploaded_file.size > MAX_UPLOAD_FILE_BYTES:
        raise ValidationError({'attachments': f'File "{safe_name}" exceeds 5MB limit.'})
    if ext in IMAGE_UPLOAD_EXTENSIONS:
        try:
            from PIL import Image, UnidentifiedImageError
            with Image.open(uploaded_file) as img:
                img.verify()
            uploaded_file.seek(0)
        except (UnidentifiedImageError, OSError, ValueError):
            raise ValidationError({'attachments': f'File "{safe_name}" is not a valid image.'})


def _sanitize_csv_cell(value: str) -> str:
    """Prevent CSV / Spreadsheet formula injection."""
    s = str(value or '')
    if s and s[0] in ('=', '+', '-', '@', '\t', '\r'):
        return "'" + s
    return s


def get_complaint_queryset(user):
    qs = Complaint.objects.select_related(
        'student', 'category', 'category__department',
        'assigned_department', 'assigned_admin',
        'ml_predicted_category', 'ml_predicted_category__department',
    ).prefetch_related('attachments', 'timeline')
    if user.role == 'student':
        return qs.filter(student=user)
    if user.role == 'dept_admin':
        if not user.department_id:
            return qs.none()
        return qs.filter(
            Q(assigned_department=user.department)
            | Q(category__department=user.department)
        )
    return qs


def _bump_cache_version(key: str):
    ver = cache.get(key) or 1
    cache.set(key, int(ver) + 1, timeout=None)


class CategoryListCreate(generics.ListCreateAPIView):
    serializer_class = CategorySerializer

    def get_queryset(self):
        qs = Category.objects.select_related('department').filter(active=True)
        dept = self.request.query_params.get('department')
        if dept:
            qs = qs.filter(department_id=dept)
        return qs

    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsAuthenticated()]
        return [IsSuperAdmin()]

    def list(self, request, *args, **kwargs):
        dept = request.query_params.get('department') or 'all'
        ver = cache.get('categories:ver') or 1
        cache_key = f'categories:active:v{ver}:dept:{dept}'
        data = cache.get(cache_key)
        if data is None:
            data = self.get_serializer(self.get_queryset(), many=True).data
            cache.set(cache_key, data, timeout=300)
        return Response(data)

    def perform_create(self, serializer):
        serializer.save()
        _bump_cache_version('categories:ver')


class CategoryDetail(generics.RetrieveUpdateDestroyAPIView):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsAuthenticated()]
        return [IsSuperAdmin()]

    def perform_update(self, serializer):
        serializer.save()
        _bump_cache_version('categories:ver')

    def perform_destroy(self, instance):
        instance.delete()
        _bump_cache_version('categories:ver')


class ComplaintList(generics.ListAPIView):
    serializer_class = ComplaintListSerializer
    permission_classes = [IsAuthenticated, ComplaintListPermission]
    filterset_fields = ['status', 'priority', 'category', 'assigned_department']

    def get_queryset(self):
        user = self.request.user
        qs = get_complaint_queryset(user)

        search = (self.request.query_params.get('search') or '').strip()
        if search:
            query = (
                Q(complaint_id__icontains=search)
                | Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(category__name__icontains=search)
            )
            # Only search student names on non-anonymous complaints so identity is never leaked
            if user.role in ('super_admin', 'dept_admin'):
                query |= Q(is_anonymous=False, student__full_name__icontains=search)
            qs = qs.filter(query)

        high_risk = self.request.query_params.get('ml_high_risk')
        if high_risk == 'true':
            qs = qs.filter(ml_escalation_risk__gte=0.65)

        return qs


class ComplaintCreate(generics.CreateAPIView):
    serializer_class = ComplaintCreateSerializer
    permission_classes = [IsAuthenticated, IsStudent]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def create(self, request, *args, **kwargs):
        files = request.FILES.getlist('attachments') if request.FILES else []
        if len(files) > MAX_UPLOAD_FILES:
            raise ValidationError({'attachments': f'Maximum {MAX_UPLOAD_FILES} files allowed.'})
        for f in files:
            _validate_upload_file(f)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        complaint = serializer.save()
        for f in files:
            ComplaintAttachment.objects.create(complaint=complaint, file=f)

        detail_data = ComplaintDetailSerializer(complaint, context={'request': request}).data
        _bump_cache_version('complaints:ver')
        return Response(detail_data, status=status.HTTP_201_CREATED)


class ComplaintDetail(generics.RetrieveAPIView):
    serializer_class = ComplaintDetailSerializer
    permission_classes = [IsAuthenticated, ComplaintStudentPermission]

    def get_queryset(self):
        return get_complaint_queryset(self.request.user)


class ComplaintUpdateStatus(generics.UpdateAPIView):
    serializer_class = ComplaintUpdateStatusSerializer
    permission_classes = [IsAuthenticated, IsSuperAdminOrDeptAdmin, ComplaintStudentPermission]

    def get_queryset(self):
        return get_complaint_queryset(self.request.user)

    def patch(self, request, *args, **kwargs):
        resp = self.partial_update(request, *args, **kwargs)
        _bump_cache_version('complaints:ver')
        try:
            obj = self.get_object()
            send_web_push_to_user(
                obj.student_id,
                title=f'Complaint Updated ({obj.complaint_id})',
                body=f'{obj.title} — Status: {obj.status.replace("_", " ").title()}',
                url=f'/student/complaints/{obj.id}',
                tag=f'comp-{obj.id}',
            )
        except Exception:
            pass
        return resp


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def complaint_add_timeline(request, pk):
    from rest_framework.generics import get_object_or_404
    complaint = get_object_or_404(get_complaint_queryset(request.user), pk=pk)
    action = (request.data.get('action') or 'Note added').strip()[:100]
    note = (request.data.get('note') or '').strip()
    if not note:
        return Response({'note': ['Note cannot be empty.']}, status=status.HTTP_400_BAD_REQUEST)
    timeline = ComplaintTimeline.objects.create(
        complaint=complaint,
        action=action,
        actor=request.user,
        note=note,
    )
    send_web_push_to_user(
        complaint.student_id,
        title=f'{action} ({complaint.complaint_id})',
        body=note[:180],
        url=f'/student/complaints/{complaint.id}',
        tag=f'comp-tl-{complaint.id}',
    )
    return Response(
        ComplaintTimelineSerializer(timeline, context={'request': request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def complaint_reanalyze_ml(request, pk):
    from rest_framework.generics import get_object_or_404
    complaint = get_object_or_404(get_complaint_queryset(request.user), pk=pk)
    _apply_ml_predictions(complaint)
    complaint.save()
    return Response(
        ComplaintDetailSerializer(complaint, context={'request': request}).data,
        status=status.HTTP_200_OK,
    )


class FeedbackCreate(generics.CreateAPIView):
    serializer_class = FeedbackSerializer
    permission_classes = [IsAuthenticated, IsStudent]

    def create(self, request, *args, **kwargs):
        complaint_id = kwargs.get('pk')
        complaint = Complaint.objects.filter(
            student=request.user, pk=complaint_id, status__in=['resolved', 'closed']
        ).first()
        if not complaint:
            raise PermissionDenied('Complaint not found or not resolved yet.')
        if hasattr(complaint, 'feedback'):
            raise ValidationError({'detail': 'Feedback already submitted.'})
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(complaint=complaint)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def notifications_list(request):
    """Return recent timeline updates relevant to the current user."""
    user = request.user
    qs = get_complaint_queryset(user)
    events = (
        ComplaintTimeline.objects.filter(complaint__in=qs)
        .select_related('complaint', 'actor')
        .order_by('-timestamp')[:30]
    )
    items = []
    for ev in events:
        actor_label = 'System'
        if ev.actor:
            if ev.complaint.is_anonymous and ev.actor_id == ev.complaint.student_id and user.role != 'student':
                actor_label = 'Anonymous Student'
            else:
                actor_label = ev.actor.full_name
        items.append({
            'id': ev.id,
            'complaint_pk': ev.complaint_id,
            'complaint_id': ev.complaint.complaint_id,
            'complaint_title': ev.complaint.title,
            'complaint_status': ev.complaint.status,
            'action': ev.action,
            'note': ev.note,
            'actor_name': actor_label,
            'timestamp': ev.timestamp,
        })
    from movements.models import MovementNotification
    mov_notifs = (
        MovementNotification.objects.filter(recipient=user)
        .select_related('movement', 'actor')
        .order_by('-created_at')[:20]
    )
    for mn in mov_notifs:
        items.append({
            'id': f'mov-{mn.id}',
            'complaint_pk': None,
            'complaint_id': mn.movement.request_id,
            'complaint_title': mn.title,
            'complaint_status': mn.movement.status,
            'action': mn.title,
            'note': mn.message,
            'actor_name': mn.actor.full_name if mn.actor else 'System',
            'timestamp': mn.created_at,
        })
    items.sort(key=lambda x: x['timestamp'], reverse=True)
    return Response({'results': items[:40]})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def sync_state(request):
    """Lightweight version fingerprint for cross-device real-time UI updates."""
    qs = get_complaint_queryset(request.user)
    agg = qs.aggregate(
        total=Count('id'),
        latest_update=Max('updated_at'),
    )
    tl_agg = ComplaintTimeline.objects.filter(complaint__in=qs).aggregate(
        latest_timeline=Max('id'),
    )
    latest_ts = agg['latest_update'].isoformat() if agg['latest_update'] else '0'
    latest_tl = tl_agg['latest_timeline'] or 0
    total = agg['total'] or 0
    return Response({
        'version': f'{total}:{latest_ts}:{latest_tl}',
        'total': total,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_stats(request):
    user = request.user
    ver = cache.get('complaints:ver') or 1
    cache_key = f'dashboard_stats:u:{user.id}:r:{user.role}:d:{user.department_id or 0}:v:{ver}'
    cached = cache.get(cache_key)
    if cached is not None:
        return Response(cached)

    qs = get_complaint_queryset(user)
    total = qs.count()
    by_priority = dict(
        qs.values('priority').annotate(c=Count('id')).values_list('priority', 'c')
    )
    pending = qs.filter(status='pending').count()
    in_progress = qs.filter(status='in_progress').count()
    resolved = qs.filter(status='resolved').count()
    closed = qs.filter(status='closed').count()
    escalated = qs.filter(status='escalated').count()
    high_risk = qs.filter(ml_escalation_risk__gte=0.65).exclude(status__in=['resolved', 'closed']).count()
    payload = {
        'total': total,
        'by_status': {
            'pending': pending,
            'in_progress': in_progress,
            'resolved': resolved,
            'closed': closed,
            'escalated': escalated,
        },
        'by_priority': by_priority,
        'ml_high_risk_open': high_risk,
    }
    cache.set(cache_key, payload, timeout=30)
    return Response(payload)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def analytics(request):
    user = request.user
    qs = get_complaint_queryset(user)
    now = timezone.now()
    last_30 = now - timedelta(days=30)
    created_per_day = list(
        qs.filter(created_at__gte=last_30)
        .annotate(day=TruncDate('created_at'))
        .values('day')
        .annotate(count=Count('id'))
        .order_by('day')
    )
    by_department = list(
        qs.values('assigned_department__name')
        .annotate(count=Count('id'))
        .order_by('-count')
    )
    by_category = list(
        qs.values('category__name')
        .annotate(count=Count('id'))
        .order_by('-count')[:10]
    )
    by_priority = list(
        qs.values('priority')
        .annotate(count=Count('id'))
        .order_by('-count')
    )
    avg_rating = Feedback.objects.filter(complaint__in=qs).aggregate(avg=Avg('rating'))['avg']

    resolved_items = qs.filter(resolved_at__isnull=False)
    durations = [
        (c.resolved_at - c.created_at).total_seconds() / 3600.0
        for c in resolved_items
        if c.resolved_at and c.created_at
    ]
    avg_resolution_hours = round(sum(durations) / len(durations), 1) if durations else None

    return Response({
        'created_per_day': created_per_day,
        'by_department': by_department,
        'by_category': by_category,
        'by_priority': by_priority,
        'avg_rating': round(float(avg_rating), 2) if avg_rating is not None else None,
        'avg_resolution_hours': avg_resolution_hours,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def export_complaints_csv(request):
    """Export complaints as CSV for reports (with formula-injection protection)."""
    qs = get_complaint_queryset(request.user)
    status_filter = request.query_params.get('status')
    if status_filter:
        qs = qs.filter(status=status_filter)

    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = 'attachment; filename="complaints_report.csv"'

    writer = csv.writer(response)
    writer.writerow([
        'Complaint ID', 'Title', 'Category', 'Status', 'Priority',
        'ML Predicted Priority', 'ML Escalation Risk', 'ML Est Hours',
        'Student', 'Assigned Dept', 'Assigned Admin', 'Created At', 'Updated At',
    ])

    for c in qs:
        writer.writerow([
            _sanitize_csv_cell(c.complaint_id),
            _sanitize_csv_cell(c.title),
            _sanitize_csv_cell(c.category.name if c.category else ''),
            _sanitize_csv_cell(c.status),
            _sanitize_csv_cell(c.priority),
            _sanitize_csv_cell(c.ml_predicted_priority),
            f"{round(c.ml_escalation_risk * 100)}%" if c.ml_escalation_risk is not None else '',
            f"{c.ml_estimated_hours:.1f}" if c.ml_estimated_hours is not None else '',
            _sanitize_csv_cell('Anonymous' if c.is_anonymous else (c.student.full_name if c.student else '')),
            _sanitize_csv_cell(c.assigned_department.name if c.assigned_department else ''),
            _sanitize_csv_cell(c.assigned_admin.full_name if c.assigned_admin else ''),
            c.created_at.strftime('%Y-%m-%d %H:%M') if c.created_at else '',
            c.updated_at.strftime('%Y-%m-%d %H:%M') if c.updated_at else '',
        ])

    return response


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def complaint_attachment_download(request, pk):
    """Serve complaint attachment only to users authorized to view that complaint."""
    attachment = get_object_or_404(
        ComplaintAttachment.objects.select_related('complaint'),
        pk=pk,
    )
    if not get_complaint_queryset(request.user).filter(pk=attachment.complaint_id).exists():
        raise PermissionDenied('You do not have permission to access this attachment.')
    if not attachment.file:
        raise Http404('Attachment file not found.')
    filename = Path(attachment.file.name).name
    return FileResponse(attachment.file.open('rb'), as_attachment=False, filename=filename)
