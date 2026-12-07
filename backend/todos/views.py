from datetime import timedelta
from django.db import transaction
from django.db.models import Count, Max, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from users.models import User
from users.permissions import IsStudent
from .models import CampusXPBonus, DailyQuoteClaim, StudentTask
from .quotes import pick_unique_daily_quote
from .serializers import StudentTaskSerializer


def _compute_streak_and_badges(user_id, completed_count, flashcard_xp=0, doubt_xp=0, rank=None):
    today = timezone.localdate()
    task_dates = set(
        StudentTask.objects.filter(
            student_id=user_id, is_completed=True, completed_at__isnull=False
        ).values_list('completed_at__date', flat=True)
    )
    claim_dates = set(
        DailyQuoteClaim.objects.filter(student_id=user_id).values_list('claim_date', flat=True)
    )
    xp_dates = set(
        CampusXPBonus.objects.filter(student_id=user_id).values_list('created_at__date', flat=True)
    )
    active_dates = task_dates | claim_dates | xp_dates

    current_streak = 0
    cursor = today if today in active_dates else (today - timedelta(days=1))
    while cursor in active_dates:
        current_streak += 1
        cursor -= timedelta(days=1)

    longest_streak = 0
    if active_dates:
        sorted_days = sorted(active_dates)
        run = 1
        longest_streak = 1
        for i in range(1, len(sorted_days)):
            if (sorted_days[i] - sorted_days[i - 1]).days == 1:
                run += 1
                longest_streak = max(longest_streak, run)
            else:
                run = 1

    badges = []
    if current_streak >= 3 or longest_streak >= 3:
        badges.append({'id': 'streak_3', 'label': '3-Day Streak', 'icon': '🔥'})
    if current_streak >= 7 or longest_streak >= 7:
        badges.append({'id': 'streak_7', 'label': '7-Day Streak', 'icon': '⚡'})
    if current_streak >= 14 or longest_streak >= 14:
        badges.append({'id': 'streak_14', 'label': '14-Day Legend', 'icon': '🏆'})
    if completed_count >= 10:
        badges.append({'id': 'task_10', 'label': 'Task Crusher', 'icon': '🎯'})
    if flashcard_xp >= 25:
        badges.append({'id': 'quiz_master', 'label': 'Quiz Master', 'icon': '📚'})
    if doubt_xp >= 15:
        badges.append({'id': 'doubt_solver', 'label': 'Doubt Solver', 'icon': '🤝'})
    if rank is not None and rank <= 3:
        badges.append({'id': 'top_3', 'label': 'Top 3 Campus', 'icon': '🥇'})

    return current_streak, longest_streak, badges


def _today_summary(user):
    today = timezone.localdate()
    today_qs = StudentTask.objects.filter(student=user, due_date=today)
    total_today = today_qs.count()
    completed_today = today_qs.filter(is_completed=True).count()
    pending_today = total_today - completed_today
    total_completed = StudentTask.objects.filter(student=user, is_completed=True).count()
    bonus_agg = CampusXPBonus.objects.filter(student=user).aggregate(
        total=Sum('points'),
        fc=Sum('points', filter=Q(source='flashcard')),
        doubt=Sum('points', filter=Q(source='doubt_helpful')),
    )
    bonus_xp = bonus_agg['total'] or 0
    flashcard_xp = bonus_agg['fc'] or 0
    doubt_xp = bonus_agg['doubt'] or 0
    current_streak, longest_streak, badges = _compute_streak_and_badges(
        user.id, total_completed, flashcard_xp, doubt_xp
    )
    claim = DailyQuoteClaim.objects.filter(student=user, claim_date=today).first()
    return {
        'today': today.isoformat(),
        'total_today': total_today,
        'completed_today': completed_today,
        'pending_today': pending_today,
        'total_completed_all_time': total_completed,
        'xp': total_completed * 10 + bonus_xp,
        'bonus_xp': bonus_xp,
        'current_streak': current_streak,
        'longest_streak': longest_streak,
        'badges': badges,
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
    """Rank all active students by Campus XP (tasks + flashcards + helpful doubts) and streaks."""
    today = timezone.localdate()
    students = (
        User.objects.filter(role=User.Role.STUDENT, is_active=True)
        .select_related('department')
        .annotate(
            completed_count=Count('student_tasks', filter=Q(student_tasks__is_completed=True), distinct=True),
            today_completed=Count(
                'student_tasks',
                filter=Q(student_tasks__is_completed=True, student_tasks__due_date=today),
                distinct=True,
            ),
            total_tasks=Count('student_tasks', distinct=True),
            last_completed_at=Max('student_tasks__completed_at'),
        )
    )

    xp_rows = CampusXPBonus.objects.values('student_id').annotate(
        total=Sum('points'),
        fc=Sum('points', filter=Q(source='flashcard')),
        doubt=Sum('points', filter=Q(source='doubt_helpful')),
    )
    xp_map = {r['student_id']: r for r in xp_rows}

    raw_entries = []
    for stu in students:
        bonus_info = xp_map.get(stu.id, {})
        bonus_xp = bonus_info.get('total') or 0
        fc_xp = bonus_info.get('fc') or 0
        doubt_xp = bonus_info.get('doubt') or 0
        xp = (stu.completed_count * 10) + bonus_xp
        raw_entries.append((stu, xp, bonus_xp, fc_xp, doubt_xp))

    raw_entries.sort(
        key=lambda item: (-item[1], -item[0].completed_count, -item[0].today_completed, item[0].full_name.lower(), item[0].id)
    )

    board = []
    my_entry = None
    for idx, (stu, xp, bonus_xp, fc_xp, doubt_xp) in enumerate(raw_entries, start=1):
        streak, longest_streak, badges = _compute_streak_and_badges(
            stu.id, stu.completed_count, fc_xp, doubt_xp, rank=idx
        )
        entry = {
            'rank': idx,
            'id': stu.id,
            'full_name': stu.full_name,
            'avatar_url': stu.avatar_url or '',
            'student_id': stu.student_id or '—',
            'department_name': stu.department.name if stu.department else 'General',
            'completed_count': stu.completed_count,
            'today_completed': stu.today_completed,
            'total_tasks': stu.total_tasks,
            'xp': xp,
            'bonus_xp': bonus_xp,
            'streak': streak,
            'longest_streak': longest_streak,
            'badges': badges,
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
