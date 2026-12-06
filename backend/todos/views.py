from django.db import transaction
from django.db.models import Count, Max, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from users.models import User
from users.permissions import IsStudent
from .models import DailyQuoteClaim, StudentTask
from .quotes import pick_unique_daily_quote
from .serializers import StudentTaskSerializer


def _today_summary(user):
    today = timezone.localdate()
    today_qs = StudentTask.objects.filter(student=user, due_date=today)
    total_today = today_qs.count()
    completed_today = today_qs.filter(is_completed=True).count()
    pending_today = total_today - completed_today
    claim = DailyQuoteClaim.objects.filter(student=user, claim_date=today).first()
    return {
        'today': today.isoformat(),
        'total_today': total_today,
        'completed_today': completed_today,
        'pending_today': pending_today,
        'total_completed_all_time': StudentTask.objects.filter(student=user, is_completed=True).count(),
        'gift_claimed_today': claim is not None,
        'today_quote': (
            {
                'text': claim.quote_text,
                'author': claim.quote_author,
                'claim_date': claim.claim_date.isoformat(),
            }
            if claim
            else None
        ),
    }


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsStudent])
def task_list(request):
    """List the logged-in student's tasks and today's completion summary."""
    qs = StudentTask.objects.filter(student=request.user)
    show_all = (request.query_params.get('all') or '').lower() == 'true'
    date_param = (request.query_params.get('date') or '').strip()
    if date_param:
        qs = qs.filter(due_date=date_param)
    elif not show_all:
        today = timezone.localdate()
        qs = qs.filter(Q(due_date=today) | Q(is_completed=False))

    return Response({
        'results': StudentTaskSerializer(qs[:200], many=True).data,
        'summary': _today_summary(request.user),
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsStudent])
def task_create(request):
    """Create a new personal to-do task for the logged-in student."""
    serializer = StudentTaskSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    task = serializer.save(student=request.user)
    return Response(
        {
            'task': StudentTaskSerializer(task).data,
            'summary': _today_summary(request.user),
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['PATCH'])
@permission_classes([IsAuthenticated, IsStudent])
def task_toggle(request, pk):
    """Toggle completion of own task; unlocks daily gift box when today's last task is finished."""
    task = get_object_or_404(StudentTask, pk=pk, student=request.user)
    now = timezone.now()
    today = timezone.localdate()

    gift_box = None
    with transaction.atomic():
        task.is_completed = not task.is_completed
        task.completed_at = now if task.is_completed else None
        task.save(update_fields=['is_completed', 'completed_at', 'updated_at'])

        if task.is_completed and task.due_date == today:
            today_qs = StudentTask.objects.filter(student=request.user, due_date=today)
            total_today = today_qs.count()
            pending_today = today_qs.filter(is_completed=False).count()
            if total_today > 0 and pending_today == 0:
                existing_claim = DailyQuoteClaim.objects.filter(
                    student=request.user, claim_date=today
                ).first()
                if existing_claim is None:
                    used = set(
                        DailyQuoteClaim.objects.filter(student=request.user).values_list('quote_index', flat=True)
                    )
                    q_idx, q_text, q_author = pick_unique_daily_quote(request.user.id, today, used)
                    existing_claim = DailyQuoteClaim.objects.create(
                        student=request.user,
                        claim_date=today,
                        quote_index=q_idx,
                        quote_text=q_text,
                        quote_author=q_author,
                    )
                    gift_box = {
                        'unlocked': True,
                        'newly_unlocked': True,
                        'quote': existing_claim.quote_text,
                        'author': existing_claim.quote_author,
                        'claim_date': today.isoformat(),
                    }
                else:
                    gift_box = {
                        'unlocked': True,
                        'newly_unlocked': False,
                        'quote': existing_claim.quote_text,
                        'author': existing_claim.quote_author,
                        'claim_date': today.isoformat(),
                    }

    return Response({
        'task': StudentTaskSerializer(task).data,
        'summary': _today_summary(request.user),
        'gift_box': gift_box,
    })


@api_view(['DELETE'])
@permission_classes([IsAuthenticated, IsStudent])
def task_delete(request, pk):
    """Delete own task."""
    task = get_object_or_404(StudentTask, pk=pk, student=request.user)
    task.delete()
    return Response({'summary': _today_summary(request.user)}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_leaderboard(request):
    """Rank all active students by completed tasks (more tasks = higher rank)."""
    today = timezone.localdate()
    students = (
        User.objects.filter(role=User.Role.STUDENT, is_active=True)
        .select_related('department')
        .annotate(
            completed_count=Count('student_tasks', filter=Q(student_tasks__is_completed=True)),
            today_completed=Count(
                'student_tasks',
                filter=Q(student_tasks__is_completed=True, student_tasks__due_date=today),
            ),
            total_tasks=Count('student_tasks'),
            last_completed_at=Max('student_tasks__completed_at'),
        )
        .order_by('-completed_count', '-today_completed', 'full_name', 'id')
    )

    board = []
    my_entry = None
    for idx, stu in enumerate(students, start=1):
        entry = {
            'rank': idx,
            'id': stu.id,
            'full_name': stu.full_name,
            'student_id': stu.student_id or '—',
            'department_name': stu.department.name if stu.department else 'General',
            'completed_count': stu.completed_count,
            'today_completed': stu.today_completed,
            'total_tasks': stu.total_tasks,
            'is_me': stu.id == request.user.id,
        }
        if entry['is_me']:
            my_entry = entry
        board.append(entry)

    return Response({
        'leaderboard': board[:100],
        'total_students': len(board),
        'my_rank': my_entry,
    })
