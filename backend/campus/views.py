import csv
import io
import re
from datetime import datetime, time as dt_time

from django.db import transaction
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from todos.models import CampusXPBonus, StudentTask
from todos.views import _compute_streak_and_badges
from users.models import User


def _is_faculty_or_admin(user) -> bool:
    return getattr(user, 'role', '') in ('dept_admin', 'super_admin')


def _resolve_target_students(request, row: dict):
    """Resolve student(s) for faculty CSV upload via row student_email/student_id, request param, or batch scope."""
    stu_email = _pick(row, 'student_email', 'email') or (request.data.get('target_student_email') or '').strip()
    stu_id = _pick(row, 'student_id', 'roll_no', 'enrollment_no') or (request.data.get('target_student_id') or '').strip()
    if stu_email:
        matches = list(User.objects.filter(role=User.Role.STUDENT, is_active=True, email__iexact=stu_email))
        if matches:
            return matches
    if stu_id:
        matches = list(User.objects.filter(role=User.Role.STUDENT, is_active=True, student_id__iexact=stu_id))
        if matches:
            return matches
    qs = User.objects.filter(role=User.Role.STUDENT, is_active=True)
    if request.user.role == User.Role.DEPT_ADMIN and request.user.department_id:
        dept_qs = qs.filter(department_id=request.user.department_id)
        if dept_qs.exists():
            return list(dept_qs)
    return list(qs)
from .models import (
    CampusRoom,
    DoubtPost,
    DoubtReply,
    FacultyCabin,
    LostFoundItem,
    PersonalTimetableSlot,
    StudentCourseAttendance,
    StudyResource,
    UniversityTimetableSlot,
)
from .serializers import (
    DoubtPostSerializer,
    DoubtReplySerializer,
    FacultyCabinSerializer,
    LostFoundItemSerializer,
    PersonalTimetableSlotSerializer,
    StudentCourseAttendanceSerializer,
    StudyResourceSerializer,
)

DAY_MAP = {
    '0': 0, 'mon': 0, 'monday': 0,
    '1': 1, 'tue': 1, 'tues': 1, 'tuesday': 1,
    '2': 2, 'wed': 2, 'wednesday': 2,
    '3': 3, 'thu': 3, 'thur': 3, 'thurs': 3, 'thursday': 3,
    '4': 4, 'fri': 4, 'friday': 4,
    '5': 5, 'sat': 5, 'saturday': 5,
    '6': 6, 'sun': 6, 'sunday': 6,
}


def _parse_day(val) -> int:
    s = str(val or '').strip().lower()
    if s in DAY_MAP:
        return DAY_MAP[s]
    for k, v in DAY_MAP.items():
        if s.startswith(k) and len(k) >= 3:
            return v
    return 0


def _parse_time(val) -> dt_time:
    s = str(val or '').strip().upper()
    for fmt in ('%H:%M', '%H:%M:%S', '%I:%M %p', '%I:%M%p', '%H.%M'):
        try:
            return datetime.strptime(s, fmt).time()
        except ValueError:
            continue
    return dt_time(9, 0)


def _read_csv_rows(request):
    raw_text = request.data.get('csv_text')
    if not raw_text and 'file' in request.FILES:
        raw_bytes = request.FILES['file'].read()
        for enc in ('utf-8-sig', 'utf-8', 'latin-1'):
            try:
                raw_text = raw_bytes.decode(enc)
                break
            except UnicodeDecodeError:
                continue
    if not raw_text or not str(raw_text).strip():
        return None
    reader = csv.DictReader(io.StringIO(str(raw_text).strip()))
    rows = []
    for row in reader:
        normalized = {(k or '').strip().lower().replace(' ', '_'): (v or '').strip() for k, v in row.items()}
        if any(normalized.values()):
            rows.append(normalized)
    return rows


def _pick(row: dict, *keys, default=''):
    for k in keys:
        if k in row and row[k] != '':
            return row[k]
    return default


def _ensure_campus_rooms_seeded():
    if CampusRoom.objects.exists():
        return
    rooms_seed = [
        ('A-101', 'A-Block', CampusRoom.RoomType.CLASSROOM, 60, 'Smart Board, AC, Wi-Fi'),
        ('A-102', 'A-Block', CampusRoom.RoomType.CLASSROOM, 60, 'Projector, AC, Wi-Fi'),
        ('A-204', 'A-Block', CampusRoom.RoomType.SEMINAR_HALL, 120, 'Audio System, Dual Projectors, AC'),
        ('B-105', 'B-Block', CampusRoom.RoomType.LAB, 45, '45 i7 Workstations, High-Speed LAN'),
        ('B-202', 'B-Block', CampusRoom.RoomType.LAB, 40, 'AI/ML GPU Lab, Dual Monitors'),
        ('B-301', 'B-Block', CampusRoom.RoomType.CLASSROOM, 55, 'Projector, Whiteboard, Wi-Fi'),
        ('C-104', 'C-Block', CampusRoom.RoomType.STUDY_ZONE, 30, 'Silent Reading Pods, Power Outlets'),
        ('LIB-2F', 'Central Library', CampusRoom.RoomType.STUDY_ZONE, 50, 'Quiet Study Tables, Wi-Fi, Charging'),
    ]
    room_objs = {}
    for num, blk, rtype, cap, fac in rooms_seed:
        room_objs[num] = CampusRoom.objects.create(
            room_number=num, block=blk, room_type=rtype, capacity=cap, facilities=fac
        )
    slots_seed = [
        ('A-101', 0, '09:00', '10:00', 'CSE-301', 'SOET', 'Dr. R. Sharma'),
        ('A-101', 0, '11:00', '12:00', 'CSE-305', 'SOET', 'Prof. A. Verma'),
        ('A-101', 1, '10:00', '11:00', 'CSE-302', 'SOET', 'Dr. N. Gupta'),
        ('B-105', 0, '10:00', '12:00', 'CSE-311L', 'SOET', 'Prof. K. Mehta'),
        ('B-105', 2, '14:00', '16:00', 'CSE-312L', 'SOET', 'Prof. K. Mehta'),
        ('B-202', 3, '09:00', '11:00', 'AIML-401L', 'SOET', 'Dr. S. Kapoor'),
        ('A-204', 4, '11:00', '13:00', 'SEM-201', 'SOMC', 'Dr. P. Nair'),
    ]
    for rnum, day, st, et, code, dept, fac in slots_seed:
        UniversityTimetableSlot.objects.create(
            room=room_objs[rnum],
            day_of_week=day,
            start_time=_parse_time(st),
            end_time=_parse_time(et),
            course_code=code,
            department=dept,
            faculty_name=fac,
        )


def _ensure_cabins_seeded():
    if FacultyCabin.objects.exists():
        return
    seed = [
        ('Dr. Ritu Sharma', 'CSE', 'Professor & HOD', 'A-210', 'A-Block', FacultyCabin.CabinStatus.AVAILABLE, '10:00 AM - 04:00 PM', 'Open for project reviews'),
        ('Prof. Ankit Verma', 'CSE', 'Assistant Professor', 'B-112', 'B-Block', FacultyCabin.CabinStatus.IN_LECTURE, '11:00 AM - 03:30 PM', 'In B-105 till 12:00 PM'),
        ('Dr. Neha Gupta', 'AI & ML', 'Associate Professor', 'B-208', 'B-Block', FacultyCabin.CabinStatus.AVAILABLE, '09:30 AM - 04:30 PM', 'Available for doubt clearing'),
        ('Prof. Karan Mehta', 'Electronics', 'Assistant Professor', 'C-103', 'C-Block', FacultyCabin.CabinStatus.BUSY, '12:00 PM - 04:00 PM', 'Department committee meeting'),
    ]
    for name, dept, desig, cab, blk, st, hrs, note in seed:
        FacultyCabin.objects.create(
            name=name, department=dept, designation=desig, cabin_number=cab,
            block=blk, status=st, office_hours=hrs, note=note
        )


def _auto_tag_lost_found(title: str, description: str, block: str, filename: str = '') -> tuple[str, str]:
    text = f"{title} {description} {filename}".lower()
    tags = []
    category_rules = [
        ('ID Card', ['id card', 'id-card', 'identity', 'smart card', 'student card', 'lanyard']),
        ('Earbuds / Audio', ['earbud', 'airpod', 'headphone', 'earphone', 'buds', 'tws']),
        ('Notebook / Book', ['notebook', 'register', 'book', 'diary', 'manual', 'notes', 'copy']),
        ('Electronics / Charger', ['charger', 'adapter', 'cable', 'laptop', 'mouse', 'pendrive', 'usb', 'powerbank', 'phone']),
        ('Keys', ['key', 'keys', 'keychain', 'bike key', 'hostel key']),
        ('Wallet / Purse', ['wallet', 'purse', 'cash', 'atm', 'cardholder']),
        ('Bottle / Flask', ['bottle', 'flask', 'thermos', 'sipper', 'tumbler']),
        ('Watch / Accessory', ['watch', 'smartwatch', 'glasses', 'spectacles', 'ring', 'bracelet']),
        ('Bag / Backpack', ['bag', 'backpack', 'pouch', 'sling']),
    ]
    for label, kws in category_rules:
        if any(kw in text for kw in kws):
            tags.append(label)
    if not tags:
        tags.append('Campus Item')

    detected_block = block.strip() if block else ''
    block_rules = [
        ('A-Block', ['a-block', 'a block', 'block a', 'a-1', 'a-2', 'a-3']),
        ('B-Block', ['b-block', 'b block', 'block b', 'b-1', 'b-2', 'b-3']),
        ('C-Block', ['c-block', 'c block', 'block c', 'c-1', 'c-2']),
        ('Central Library', ['library', 'lib-']),
        ('Cafeteria', ['cafeteria', 'canteen', 'cafe', 'food court']),
        ('Hostel', ['hostel', 'dorm', 'mess']),
        ('Auditorium', ['auditorium', 'audi', 'seminar']),
    ]
    for blk_name, kws in block_rules:
        if any(kw in text for kw in kws):
            if not detected_block:
                detected_block = blk_name
            tags.append(blk_name)
            break
    if not detected_block:
        detected_block = 'A-Block'
    if detected_block not in tags:
        tags.append(detected_block)

    return ', '.join(dict.fromkeys(tags)), detected_block


def _build_flashcards_for_resource(resource: StudyResource):
    lines = [
        ln.strip(' -•\t')
        for ln in re.split(r'[\n.!?;]+', resource.content_text or '')
        if len(ln.strip()) >= 18
    ]
    cards = []
    for idx, ln in enumerate(lines[:5], start=1):
        if ':' in ln:
            term, definition = ln.split(':', 1)
            cards.append({
                'id': idx,
                'front': f"Explain: {term.strip()}",
                'back': definition.strip(),
                'hint': f"{resource.subject} • {resource.semester}",
            })
        else:
            words = ln.split()
            topic = ' '.join(words[:4]) + ('...' if len(words) > 4 else '')
            cards.append({
                'id': idx,
                'front': f"Key Concept #{idx} ({resource.subject}): {topic}",
                'back': ln,
                'hint': resource.title,
            })

    defaults = [
        (
            f"What is the core objective of {resource.subject} ({resource.semester})?",
            f"Master the foundational concepts, problem-solving patterns, and past exam questions covered in {resource.title}.",
        ),
        (
            f"Exam Strategy for {resource.subject} {resource.get_resource_type_display()}",
            f"Focus on high-weightage derivations, definitions, and numerical/code patterns from {resource.year or 'recent'} papers.",
        ),
        (
            f"Quick Recall: Which course & term is '{resource.title}' mapped to?",
            f"{resource.course} — {resource.semester} ({resource.subject}).",
        ),
        (
            f"5-Min Revision Tip for {resource.subject}",
            "Review diagrams, time/space complexities or formulas first, then solve 2 past-year questions under timed conditions.",
        ),
        (
            "Self-Check: Can you summarize the main unit in 3 bullet points?",
            "Active recall boosts exam retention by 2x compared to passive re-reading. Mark complete to claim +25 XP!",
        ),
    ]
    while len(cards) < 5:
        q, a = defaults[len(cards)]
        cards.append({
            'id': len(cards) + 1,
            'front': q,
            'back': a,
            'hint': f"{resource.subject} • {resource.course}",
        })
    return cards


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def campus_hub_summary(request):
    """Aggregated live stats for the post-login Glass UI Campus Hub."""
    _ensure_campus_rooms_seeded()
    _ensure_cabins_seeded()

    now_local = timezone.localtime()
    day_idx = now_local.weekday()
    now_time = now_local.time()

    # Live free rooms count
    total_rooms = CampusRoom.objects.count()
    occupied_ids = set(
        UniversityTimetableSlot.objects.filter(
            day_of_week=day_idx, start_time__lte=now_time, end_time__gt=now_time
        ).values_list('room_id', flat=True)
    )
    free_rooms_count = max(0, total_rooms - len(occupied_ids))

    # Attendance summary
    courses = list(StudentCourseAttendance.objects.filter(student=request.user))
    if courses:
        tot_cls = sum(c.total_classes for c in courses)
        att_cls = sum(c.attended_classes for c in courses)
        overall_att = round((att_cls / tot_cls) * 100.0, 1) if tot_cls > 0 else 100.0
        at_risk = sum(1 for c in courses if c.percentage < c.target_percent)
    else:
        overall_att = None
        at_risk = 0

    # Next upcoming class today
    next_slot = (
        PersonalTimetableSlot.objects.filter(
            student=request.user, day_of_week=day_idx, start_time__gte=now_time
        )
        .order_by('start_time')
        .first()
    )

    # Streak & XP
    completed_tasks = StudentTask.objects.filter(student=request.user, is_completed=True).count()
    bonus_xp = sum(
        CampusXPBonus.objects.filter(student=request.user).values_list('points', flat=True)
    )
    streak, longest_streak, badges = _compute_streak_and_badges(request.user.id, completed_tasks)

    return Response({
        'free_rooms_count': free_rooms_count,
        'total_rooms_count': total_rooms,
        'overall_attendance': overall_att,
        'at_risk_courses': at_risk,
        'courses_count': len(courses),
        'next_class': PersonalTimetableSlotSerializer(next_slot).data if next_slot else None,
        'resources_count': StudyResource.objects.count(),
        'open_doubts_count': DoubtPost.objects.filter(is_resolved=False).count(),
        'available_cabins_count': FacultyCabin.objects.filter(status=FacultyCabin.CabinStatus.AVAILABLE).count(),
        'open_lost_found_count': LostFoundItem.objects.filter(status=LostFoundItem.ItemStatus.OPEN).count(),
        'streak': streak,
        'longest_streak': longest_streak,
        'xp': completed_tasks * 10 + bonus_xp,
        'badges_count': len(badges),
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def attendance_list_create(request):
    if request.method == 'GET':
        if _is_faculty_or_admin(request.user):
            stu_email = (request.query_params.get('student_email') or '').strip()
            qs = StudentCourseAttendance.objects.select_related('student')
            if stu_email:
                qs = qs.filter(student__email__iexact=stu_email)
            elif request.user.role == User.Role.DEPT_ADMIN and request.user.department_id:
                qs = qs.filter(student__department_id=request.user.department_id)
            return Response({'results': StudentCourseAttendanceSerializer(qs[:100], many=True).data})
        qs = StudentCourseAttendance.objects.filter(student=request.user)
        return Response({'results': StudentCourseAttendanceSerializer(qs, many=True).data})

    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can add or modify official attendance.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    serializer = StudentCourseAttendanceSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    code = serializer.validated_data['course_code'].strip().upper()
    targets = _resolve_target_students(request, {'student_email': request.data.get('student_email', '')})
    if not targets:
        return Response({'detail': 'No matching active students found.'}, status=status.HTTP_404_NOT_FOUND)
    last_obj = None
    for stu in targets:
        last_obj, _ = StudentCourseAttendance.objects.update_or_create(
            student=stu,
            course_code=code,
            defaults={
                'course_name': serializer.validated_data['course_name'],
                'faculty_name': serializer.validated_data.get('faculty_name', ''),
                'total_classes': serializer.validated_data.get('total_classes', 0),
                'attended_classes': min(
                    serializer.validated_data.get('attended_classes', 0),
                    serializer.validated_data.get('total_classes', 0),
                ),
                'target_percent': serializer.validated_data.get('target_percent', 75),
            },
        )
    return Response(StudentCourseAttendanceSerializer(last_obj).data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def attendance_mark(request, pk):
    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can mark attendance.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    obj = get_object_or_404(StudentCourseAttendance, pk=pk)
    action = (request.data.get('action') or 'present').lower()
    if action == 'present':
        obj.total_classes += 1
        obj.attended_classes += 1
    elif action == 'absent':
        obj.total_classes += 1
    obj.save(update_fields=['total_classes', 'attended_classes', 'updated_at'])
    return Response(StudentCourseAttendanceSerializer(obj).data)


@api_view(['DELETE', 'PATCH'])
@permission_classes([IsAuthenticated])
def attendance_detail(request, pk):
    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can edit or delete attendance records.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    obj = get_object_or_404(StudentCourseAttendance, pk=pk)
    if request.method == 'DELETE':
        obj.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    serializer = StudentCourseAttendanceSerializer(obj, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def attendance_import_csv(request):
    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can upload attendance CSV files.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    rows = _read_csv_rows(request)
    if not rows:
        return Response({'detail': 'No valid CSV rows found.'}, status=status.HTTP_400_BAD_REQUEST)
    imported = 0
    affected_students = set()
    with transaction.atomic():
        for r in rows:
            code = _pick(r, 'course_code', 'code', 'subject_code').upper()
            name = _pick(r, 'course_name', 'subject', 'subject_name', 'name')
            if not code and not name:
                continue
            if not code:
                code = re.sub(r'[^A-Z0-9]+', '', name.upper())[:10] or f'SUB{imported+1}'
            total = int(float(_pick(r, 'total_classes', 'total', 'conducted', default='0') or 0))
            attended = int(float(_pick(r, 'attended_classes', 'attended', 'present', default='0') or 0))
            target = int(float(_pick(r, 'target_percent', 'target', default='75') or 75))
            faculty = _pick(r, 'faculty_name', 'faculty', 'professor', default='')
            targets = _resolve_target_students(request, r)
            for stu in targets:
                StudentCourseAttendance.objects.update_or_create(
                    student=stu,
                    course_code=code[:32],
                    defaults={
                        'course_name': (name or code)[:160],
                        'faculty_name': faculty[:120],
                        'total_classes': max(0, total),
                        'attended_classes': max(0, min(attended, total if total > 0 else attended)),
                        'target_percent': max(50, min(95, target)),
                    },
                )
                affected_students.add(stu.id)
            imported += 1
    return Response({
        'imported': imported,
        'students_updated': len(affected_students),
        'results': [],
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def timetable_list_create(request):
    if request.method == 'GET':
        if _is_faculty_or_admin(request.user):
            stu_email = (request.query_params.get('student_email') or '').strip()
            qs = PersonalTimetableSlot.objects.select_related('student')
            if stu_email:
                qs = qs.filter(student__email__iexact=stu_email)
            elif request.user.role == User.Role.DEPT_ADMIN and request.user.department_id:
                qs = qs.filter(student__department_id=request.user.department_id)
            return Response({'results': PersonalTimetableSlotSerializer(qs[:120], many=True).data})
        qs = PersonalTimetableSlot.objects.filter(student=request.user)
        return Response({'results': PersonalTimetableSlotSerializer(qs, many=True).data})

    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can modify the official timetable.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    serializer = PersonalTimetableSlotSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    targets = _resolve_target_students(request, {'student_email': request.data.get('student_email', '')})
    if not targets:
        return Response({'detail': 'No matching active students found.'}, status=status.HTTP_404_NOT_FOUND)
    last_obj = None
    for stu in targets:
        last_obj = PersonalTimetableSlot.objects.create(
            student=stu,
            day_of_week=serializer.validated_data['day_of_week'],
            start_time=serializer.validated_data['start_time'],
            end_time=serializer.validated_data['end_time'],
            course_code=serializer.validated_data['course_code'],
            course_name=serializer.validated_data['course_name'],
            room_number=serializer.validated_data.get('room_number', ''),
            faculty_name=serializer.validated_data.get('faculty_name', ''),
        )
    return Response(PersonalTimetableSlotSerializer(last_obj).data, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def timetable_delete(request, pk):
    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can delete timetable slots.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    obj = get_object_or_404(PersonalTimetableSlot, pk=pk)
    obj.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def timetable_import_csv(request):
    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can upload timetable CSV files.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    rows = _read_csv_rows(request)
    if not rows:
        return Response({'detail': 'No valid CSV rows found.'}, status=status.HTTP_400_BAD_REQUEST)
    replace = str(request.data.get('replace', 'false')).lower() == 'true'
    imported = 0
    cleared_students = set()
    affected_students = set()
    with transaction.atomic():
        for r in rows:
            code = _pick(r, 'course_code', 'code', 'subject_code', default='CLASS').upper()
            name = _pick(r, 'course_name', 'subject', 'subject_name', default=code)
            day = _parse_day(_pick(r, 'day_of_week', 'day', 'weekday', default='mon'))
            st = _parse_time(_pick(r, 'start_time', 'start', 'from', default='09:00'))
            et = _parse_time(_pick(r, 'end_time', 'end', 'to', default='10:00'))
            room = _pick(r, 'room_number', 'room', 'lab', default='')
            fac = _pick(r, 'faculty_name', 'faculty', 'professor', default='')
            targets = _resolve_target_students(request, r)
            for stu in targets:
                if replace and stu.id not in cleared_students:
                    PersonalTimetableSlot.objects.filter(student=stu).delete()
                    cleared_students.add(stu.id)
                PersonalTimetableSlot.objects.create(
                    student=stu,
                    day_of_week=day,
                    start_time=st,
                    end_time=et,
                    course_code=code[:32],
                    course_name=name[:160],
                    room_number=room[:40],
                    faculty_name=fac[:120],
                )
                affected_students.add(stu.id)
            imported += 1
    return Response({
        'imported': imported,
        'students_updated': len(affected_students),
        'results': [],
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def rooms_live_finder(request):
    _ensure_campus_rooms_seeded()
    now_local = timezone.localtime()
    day_param = request.query_params.get('day')
    time_param = request.query_params.get('time')
    day_idx = _parse_day(day_param) if day_param not in (None, '') else now_local.weekday()
    check_time = _parse_time(time_param) if time_param else now_local.time()

    block_filter = (request.query_params.get('block') or '').strip()
    type_filter = (request.query_params.get('room_type') or '').strip()

    rooms_qs = CampusRoom.objects.prefetch_related('schedule_slots').all()
    if block_filter:
        rooms_qs = rooms_qs.filter(block__iexact=block_filter)
    if type_filter:
        rooms_qs = rooms_qs.filter(room_type=type_filter)

    results = []
    for rm in rooms_qs:
        day_slots = sorted(
            [s for s in rm.schedule_slots.all() if s.day_of_week == day_idx],
            key=lambda x: x.start_time,
        )
        current_slot = next(
            (s for s in day_slots if s.start_time <= check_time < s.end_time),
            None,
        )
        next_slot = next((s for s in day_slots if s.start_time > check_time), None)
        results.append({
            'id': rm.id,
            'room_number': rm.room_number,
            'block': rm.block,
            'room_type': rm.room_type,
            'room_type_label': rm.get_room_type_display(),
            'capacity': rm.capacity,
            'facilities': rm.facilities,
            'is_free': current_slot is None,
            'current_class': (
                {
                    'course_code': current_slot.course_code,
                    'faculty_name': current_slot.faculty_name,
                    'until': current_slot.end_time.strftime('%H:%M'),
                }
                if current_slot
                else None
            ),
            'next_class': (
                {
                    'course_code': next_slot.course_code,
                    'at': next_slot.start_time.strftime('%H:%M'),
                }
                if next_slot
                else None
            ),
        })

    results.sort(key=lambda r: (not r['is_free'], r['block'], r['room_number']))
    blocks = list(CampusRoom.objects.values_list('block', flat=True).distinct().order_by('block'))
    return Response({
        'checked_day': day_idx,
        'checked_time': check_time.strftime('%H:%M'),
        'free_count': sum(1 for r in results if r['is_free']),
        'total_count': len(results),
        'blocks': blocks,
        'results': results,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def rooms_import_csv(request):
    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can upload the university room timetable CSV.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    rows = _read_csv_rows(request)
    if not rows:
        return Response({'detail': 'No valid CSV rows found.'}, status=status.HTTP_400_BAD_REQUEST)
    replace = str(request.data.get('replace', 'false')).lower() == 'true'
    imported_slots = 0
    with transaction.atomic():
        if replace:
            UniversityTimetableSlot.objects.all().delete()
        for r in rows:
            room_num = _pick(r, 'room_number', 'room', 'lab').upper()
            if not room_num:
                continue
            blk = _pick(r, 'block', 'building', default='A-Block')
            rtype_raw = _pick(r, 'room_type', 'type', default='classroom').lower()
            rtype = CampusRoom.RoomType.CLASSROOM
            if 'lab' in rtype_raw:
                rtype = CampusRoom.RoomType.LAB
            elif 'seminar' in rtype_raw or 'hall' in rtype_raw:
                rtype = CampusRoom.RoomType.SEMINAR_HALL
            elif 'study' in rtype_raw or 'lib' in rtype_raw:
                rtype = CampusRoom.RoomType.STUDY_ZONE
            cap = int(float(_pick(r, 'capacity', 'seats', default='60') or 60))
            fac = _pick(r, 'facilities', default='Projector, Wi-Fi')

            room_obj, _ = CampusRoom.objects.update_or_create(
                room_number=room_num[:40],
                defaults={
                    'block': blk[:60],
                    'room_type': rtype,
                    'capacity': max(5, cap),
                    'facilities': fac[:200],
                },
            )
            st_raw = _pick(r, 'start_time', 'start')
            et_raw = _pick(r, 'end_time', 'end')
            if st_raw and et_raw:
                UniversityTimetableSlot.objects.create(
                    room=room_obj,
                    day_of_week=_parse_day(_pick(r, 'day_of_week', 'day', default='mon')),
                    start_time=_parse_time(st_raw),
                    end_time=_parse_time(et_raw),
                    course_code=_pick(r, 'course_code', 'code', 'subject', default='CLASS')[:40],
                    department=_pick(r, 'department', 'dept', default='SOET')[:100],
                    faculty_name=_pick(r, 'faculty_name', 'faculty', default='')[:120],
                )
                imported_slots += 1

    return Response({'imported_slots': imported_slots, 'total_rooms': CampusRoom.objects.count()})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def resources_list_create(request):
    if request.method == 'GET':
        qs = StudyResource.objects.select_related('uploaded_by').all()
        rtype = (request.query_params.get('resource_type') or '').strip()
        q = (request.query_params.get('q') or '').strip()
        if rtype:
            qs = qs.filter(resource_type=rtype)
        if q:
            qs = qs.filter(
                Q(title__icontains=q) | Q(subject__icontains=q) | Q(course__icontains=q) | Q(semester__icontains=q)
            )
        return Response({'results': StudyResourceSerializer(qs[:100], many=True, context={'request': request}).data})

    serializer = StudyResourceSerializer(data=request.data, context={'request': request})
    serializer.is_valid(raise_exception=True)
    is_staff = request.user.role in ('dept_admin', 'super_admin')
    obj = serializer.save(uploaded_by=request.user, is_verified=is_staff)
    return Response(
        StudyResourceSerializer(obj, context={'request': request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def resource_verify(request, pk):
    if request.user.role not in ('dept_admin', 'super_admin'):
        return Response({'detail': 'Only faculty/admin can verify resources.'}, status=status.HTTP_403_FORBIDDEN)
    obj = get_object_or_404(StudyResource, pk=pk)
    obj.is_verified = not obj.is_verified
    obj.save(update_fields=['is_verified'])
    return Response(StudyResourceSerializer(obj, context={'request': request}).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def resource_flashcards(request, pk):
    obj = get_object_or_404(StudyResource, pk=pk)
    StudyResource.objects.filter(pk=pk).update(downloads_count=F('downloads_count') + 1)
    return Response({
        'resource_id': obj.id,
        'title': obj.title,
        'subject': obj.subject,
        'cards': _build_flashcards_for_resource(obj),
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def flashcard_complete_xp(request):
    resource_id = request.data.get('resource_id') or 'general'
    today = timezone.localdate().isoformat()
    ref_key = f"fc:{resource_id}:{today}"
    already = CampusXPBonus.objects.filter(student=request.user, reference_key=ref_key).exists()
    awarded = 0
    if not already:
        CampusXPBonus.objects.create(
            student=request.user, source='flashcard', points=25, reference_key=ref_key
        )
        awarded = 25
    total_bonus = sum(CampusXPBonus.objects.filter(student=request.user).values_list('points', flat=True))
    return Response({'awarded_xp': awarded, 'already_claimed_today': already, 'total_bonus_xp': total_bonus})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def cabins_list_create(request):
    _ensure_cabins_seeded()
    if request.method == 'GET':
        qs = FacultyCabin.objects.all()
        q = (request.query_params.get('q') or '').strip()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(department__icontains=q) | Q(cabin_number__icontains=q))
        return Response({'results': FacultyCabinSerializer(qs, many=True).data})

    if request.user.role not in ('dept_admin', 'super_admin'):
        return Response({'detail': 'Only faculty/admin can add cabin entries.'}, status=status.HTTP_403_FORBIDDEN)
    serializer = FacultyCabinSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    obj = serializer.save(updated_by=request.user)
    return Response(FacultyCabinSerializer(obj).data, status=status.HTTP_201_CREATED)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def cabin_update_status(request, pk):
    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can update cabin availability.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    obj = get_object_or_404(FacultyCabin, pk=pk)
    new_status = request.data.get('status')
    if new_status in dict(FacultyCabin.CabinStatus.choices):
        obj.status = new_status
    if 'note' in request.data:
        obj.note = str(request.data.get('note') or '')[:200]
    obj.updated_by = request.user
    obj.save()
    return Response(FacultyCabinSerializer(obj).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def cabins_import_csv(request):
    if not _is_faculty_or_admin(request.user):
        return Response(
            {'detail': 'Only faculty or department admins can upload faculty cabins CSV.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    rows = _read_csv_rows(request)
    if not rows:
        return Response({'detail': 'No valid CSV rows found.'}, status=status.HTTP_400_BAD_REQUEST)
    imported = 0
    with transaction.atomic():
        for r in rows:
            name = _pick(r, 'name', 'faculty_name', 'faculty', 'professor')
            cabin = _pick(r, 'cabin_number', 'cabin', 'room')
            if not name or not cabin:
                continue
            st_raw = _pick(r, 'status', default='available').lower()
            st = FacultyCabin.CabinStatus.AVAILABLE
            if 'lect' in st_raw or 'class' in st_raw:
                st = FacultyCabin.CabinStatus.IN_LECTURE
            elif 'busy' in st_raw or 'meet' in st_raw:
                st = FacultyCabin.CabinStatus.BUSY
            elif 'away' in st_raw or 'leave' in st_raw:
                st = FacultyCabin.CabinStatus.AWAY
            FacultyCabin.objects.update_or_create(
                name=name[:120],
                cabin_number=cabin[:40],
                defaults={
                    'department': _pick(r, 'department', 'dept', default='CSE')[:100],
                    'designation': _pick(r, 'designation', default='Faculty')[:100],
                    'block': _pick(r, 'block', default='A-Block')[:60],
                    'status': st,
                    'office_hours': _pick(r, 'office_hours', 'hours', default='10:00 AM - 04:00 PM')[:100],
                    'note': _pick(r, 'note', default='')[:200],
                    'updated_by': request.user,
                },
            )
            imported += 1
    return Response({'imported': imported, 'results': FacultyCabinSerializer(FacultyCabin.objects.all(), many=True).data})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def doubts_list_create(request):
    if request.method == 'GET':
        qs = DoubtPost.objects.select_related('author').prefetch_related('replies__author').all()
        q = (request.query_params.get('q') or '').strip()
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(subject__icontains=q) | Q(description__icontains=q))
        return Response({'results': DoubtPostSerializer(qs[:80], many=True).data})

    serializer = DoubtPostSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    obj = serializer.save(author=request.user)
    return Response(DoubtPostSerializer(obj).data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def doubt_add_reply(request, pk):
    doubt = get_object_or_404(DoubtPost, pk=pk)
    serializer = DoubtReplySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    reply = serializer.save(doubt=doubt, author=request.user)
    return Response(DoubtReplySerializer(reply).data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def doubt_mark_helpful(request, pk, reply_id):
    doubt = get_object_or_404(DoubtPost, pk=pk)
    if doubt.author_id != request.user.id and request.user.role not in ('dept_admin', 'super_admin'):
        return Response({'detail': 'Only the doubt author or faculty can mark an answer helpful.'}, status=status.HTTP_403_FORBIDDEN)
    reply = get_object_or_404(DoubtReply, pk=reply_id, doubt=doubt)
    if not reply.is_helpful:
        reply.is_helpful = True
        reply.save(update_fields=['is_helpful'])
        doubt.is_resolved = True
        doubt.save(update_fields=['is_resolved'])
        if reply.author_id != doubt.author_id:
            CampusXPBonus.objects.get_or_create(
                student=reply.author,
                reference_key=f"doubt_reply:{reply.id}",
                defaults={'source': 'doubt_helpful', 'points': 15},
            )
    return Response(DoubtPostSerializer(doubt).data)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def lost_found_list_create(request):
    if request.method == 'GET':
        qs = LostFoundItem.objects.select_related('reporter').all()
        item_type = (request.query_params.get('item_type') or '').strip()
        if item_type in ('lost', 'found'):
            qs = qs.filter(item_type=item_type)
        return Response({'results': LostFoundItemSerializer(qs[:100], many=True, context={'request': request}).data})

    serializer = LostFoundItemSerializer(data=request.data, context={'request': request})
    serializer.is_valid(raise_exception=True)
    photo_file = request.FILES.get('photo')
    tags, detected_block = _auto_tag_lost_found(
        serializer.validated_data.get('title', ''),
        serializer.validated_data.get('description', ''),
        serializer.validated_data.get('block', ''),
        getattr(photo_file, 'name', ''),
    )
    obj = serializer.save(reporter=request.user, ai_tags=tags, block=detected_block)
    return Response(
        LostFoundItemSerializer(obj, context={'request': request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def lost_found_handover(request, pk):
    obj = get_object_or_404(LostFoundItem, pk=pk)
    if not _is_faculty_or_admin(request.user) and obj.reporter_id != request.user.id:
        return Response(
            {'detail': 'Only the item reporter or faculty/admin can log a verified handover.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    receiver = (request.data.get('handed_over_to') or request.user.full_name).strip()[:160]
    obj.status = LostFoundItem.ItemStatus.HANDED_OVER
    obj.handed_over_to = receiver
    obj.handed_over_at = timezone.now()
    obj.save(update_fields=['status', 'handed_over_to', 'handed_over_at'])
    return Response(LostFoundItemSerializer(obj, context={'request': request}).data)
