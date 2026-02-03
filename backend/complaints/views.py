from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.http import HttpResponse
import csv
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.db.models import Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone
from datetime import timedelta
from users.permissions import IsSuperAdminOrDeptAdmin, IsStudent
from .models import Category, Complaint, ComplaintAttachment, ComplaintTimeline, Feedback
from .serializers import (
    CategorySerializer,
    ComplaintListSerializer,
    ComplaintDetailSerializer,
    ComplaintCreateSerializer,
    ComplaintUpdateStatusSerializer,
    ComplaintAttachmentSerializer,
    ComplaintTimelineSerializer,
    FeedbackSerializer,
)
from .permissions import ComplaintStudentPermission, ComplaintListPermission


def get_complaint_queryset(user):
    qs = Complaint.objects.select_related(
        'student', 'category', 'category__department',
        'assigned_department', 'assigned_admin'
    ).prefetch_related('attachments', 'timeline')
    if user.role == 'student':
        return qs.filter(student=user)
    if user.role == 'dept_admin' and user.department_id:
        return qs.filter(
            Q(assigned_department=user.department) |
            Q(category__department=user.department)
        )
    return qs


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
        return [IsSuperAdminOrDeptAdmin()]


class CategoryDetail(generics.RetrieveUpdateDestroyAPIView):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsSuperAdminOrDeptAdmin]


class ComplaintList(generics.ListAPIView):
    serializer_class = ComplaintListSerializer
    permission_classes = [IsAuthenticated, ComplaintListPermission]
    filterset_fields = ['status', 'priority', 'category', 'assigned_department']

    def get_queryset(self):
        return get_complaint_queryset(self.request.user)


class ComplaintCreate(generics.CreateAPIView):
    serializer_class = ComplaintCreateSerializer
    permission_classes = [IsAuthenticated, IsStudent]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def perform_create(self, serializer):
        complaint = serializer.save()
        files = self.request.FILES.getlist('attachments') if self.request.FILES else []
        for f in files:
            ComplaintAttachment.objects.create(complaint=complaint, file=f)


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
        return self.partial_update(request, *args, **kwargs)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def complaint_add_timeline(request, pk):
    from rest_framework.generics import get_object_or_404
    complaint = get_object_or_404(get_complaint_queryset(request.user), pk=pk)
    action = request.data.get('action', 'Note added')
    note = request.data.get('note', '')
    timeline = ComplaintTimeline.objects.create(
        complaint=complaint,
        action=action,
        actor=request.user,
        note=note
    )
    return Response(
        ComplaintTimelineSerializer(timeline).data,
        status=status.HTTP_201_CREATED
    )


class FeedbackCreate(generics.CreateAPIView):
    serializer_class = FeedbackSerializer
    permission_classes = [IsAuthenticated, IsStudent]

    def create(self, request, *args, **kwargs):
        from rest_framework.exceptions import PermissionDenied, ValidationError
        complaint_id = kwargs.get('pk')
        complaint = Complaint.objects.filter(
            student=request.user, pk=complaint_id, status='resolved'
        ).first()
        if not complaint:
            raise PermissionDenied('Complaint not found or not resolved.')
        if hasattr(complaint, 'feedback'):
            raise ValidationError({'detail': 'Feedback already submitted.'})
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(complaint=complaint)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_stats(request):
    user = request.user
    qs = get_complaint_queryset(user)
    total = qs.count()
    by_status = dict(
        qs.values('status').annotate(c=Count('id')).values_list('status', 'c')
    )
    by_priority = dict(
        qs.values('priority').annotate(c=Count('id')).values_list('priority', 'c')
    )
    pending = qs.filter(status='pending').count()
    in_progress = qs.filter(status='in_progress').count()
    resolved = qs.filter(status='resolved').count()
    closed = qs.filter(status='closed').count()
    escalated = qs.filter(status='escalated').count()
    return Response({
        'total': total,
        'by_status': {
            'pending': pending,
            'in_progress': in_progress,
            'resolved': resolved,
            'closed': closed,
            'escalated': escalated,
        },
        'by_priority': by_priority,
    })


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
    return Response({
        'created_per_day': created_per_day,
        'by_department': by_department,
        'by_category': by_category,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def export_complaints_csv(request):
    """Export complaints as CSV for reports."""
    qs = get_complaint_queryset(request.user)
    status_filter = request.query_params.get('status')
    if status_filter:
        qs = qs.filter(status=status_filter)

    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = 'attachment; filename="complaints_report.csv"'

    writer = csv.writer(response)
    writer.writerow([
        'Complaint ID', 'Title', 'Category', 'Status', 'Priority', 'Student', 'Assigned Dept',
        'Assigned Admin', 'Created At', 'Updated At'
    ])

    for c in qs:
        writer.writerow([
            c.complaint_id,
            c.title,
            c.category.name if c.category else '',
            c.status,
            c.priority,
            'Anonymous' if c.is_anonymous else (c.student.full_name if c.student else ''),
            c.assigned_department.name if c.assigned_department else '',
            c.assigned_admin.full_name if c.assigned_admin else '',
            c.created_at.strftime('%Y-%m-%d %H:%M') if c.created_at else '',
            c.updated_at.strftime('%Y-%m-%d %H:%M') if c.updated_at else '',
        ])

    return response
