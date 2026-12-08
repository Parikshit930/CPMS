import math
from django.conf import settings
from django.db import models
from django.utils import timezone


class StudentCourseAttendance(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='attendance_courses',
    )
    course_code = models.CharField(max_length=32)
    course_name = models.CharField(max_length=160)
    faculty_name = models.CharField(max_length=120, blank=True, default='')
    total_classes = models.PositiveIntegerField(default=0)
    attended_classes = models.PositiveIntegerField(default=0)
    target_percent = models.PositiveSmallIntegerField(default=75)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [('student', 'course_code')]
        ordering = ['course_code']

    @property
    def percentage(self) -> float:
        if self.total_classes <= 0:
            return 100.0
        return round((self.attended_classes / self.total_classes) * 100.0, 1)

    @property
    def safe_bunk(self) -> int:
        if self.total_classes <= 0:
            return 0
        target = max(1, min(99, self.target_percent))
        if self.percentage < target:
            return 0
        max_total = math.floor((self.attended_classes * 100.0) / target)
        return max(0, max_total - self.total_classes)

    @property
    def needed_to_attend(self) -> int:
        target = max(1, min(99, self.target_percent))
        if self.total_classes <= 0 or self.percentage >= target:
            return 0
        num = (target * self.total_classes) - (100 * self.attended_classes)
        den = 100 - target
        return max(1, math.ceil(num / den))


class PersonalTimetableSlot(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='timetable_slots',
    )
    day_of_week = models.PositiveSmallIntegerField(help_text='0=Monday .. 6=Sunday')
    start_time = models.TimeField()
    end_time = models.TimeField()
    course_code = models.CharField(max_length=32)
    course_name = models.CharField(max_length=160)
    room_number = models.CharField(max_length=40, blank=True, default='')
    faculty_name = models.CharField(max_length=120, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['day_of_week', 'start_time']
        indexes = [models.Index(fields=['student', 'day_of_week', 'start_time'])]


class CampusRoom(models.Model):
    class RoomType(models.TextChoices):
        CLASSROOM = 'classroom', 'Classroom'
        LAB = 'lab', 'Computer / Tech Lab'
        SEMINAR_HALL = 'seminar_hall', 'Seminar Hall'
        STUDY_ZONE = 'study_zone', 'Quiet Study Zone'

    room_number = models.CharField(max_length=40, unique=True)
    block = models.CharField(max_length=60, default='A-Block')
    room_type = models.CharField(max_length=24, choices=RoomType.choices, default=RoomType.CLASSROOM)
    capacity = models.PositiveIntegerField(default=60)
    facilities = models.CharField(max_length=200, blank=True, default='Projector, AC, Wi-Fi')

    class Meta:
        ordering = ['block', 'room_number']


class UniversityTimetableSlot(models.Model):
    room = models.ForeignKey(CampusRoom, on_delete=models.CASCADE, related_name='schedule_slots')
    day_of_week = models.PositiveSmallIntegerField(help_text='0=Monday .. 6=Sunday')
    start_time = models.TimeField()
    end_time = models.TimeField()
    course_code = models.CharField(max_length=40)
    department = models.CharField(max_length=100, blank=True, default='SOET')
    faculty_name = models.CharField(max_length=120, blank=True, default='')

    class Meta:
        ordering = ['day_of_week', 'start_time']
        indexes = [models.Index(fields=['day_of_week', 'start_time', 'end_time'])]


class StudyResource(models.Model):
    class ResourceType(models.TextChoices):
        PYQ = 'pyq', 'Previous Year Question Paper (PYQ)'
        NOTES = 'notes', 'Unit Notes'
        LAB_MANUAL = 'lab_manual', 'Lab Manual'

    title = models.CharField(max_length=200)
    resource_type = models.CharField(max_length=20, choices=ResourceType.choices, default=ResourceType.PYQ)
    course = models.CharField(max_length=100, default='B.Tech CSE')
    semester = models.CharField(max_length=32, default='Sem 4')
    subject = models.CharField(max_length=120)
    year = models.CharField(max_length=16, blank=True, default='2025')
    file = models.FileField(upload_to='study_hub/', null=True, blank=True)
    external_url = models.URLField(max_length=500, blank=True, default='')
    content_text = models.TextField(
        blank=True,
        default='',
        help_text='Key concepts / questions / notes summary used to generate 5-min AI flashcards.',
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='study_resources'
    )
    is_verified = models.BooleanField(default=False)
    downloads_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_verified', '-created_at']


class FacultyCabin(models.Model):
    class CabinStatus(models.TextChoices):
        AVAILABLE = 'available', 'Available in Cabin'
        IN_LECTURE = 'in_lecture', 'In Lecture'
        BUSY = 'busy', 'Busy / Meeting'
        AWAY = 'away', 'Away / Leave'

    name = models.CharField(max_length=120)
    department = models.CharField(max_length=100, default='CSE')
    designation = models.CharField(max_length=100, blank=True, default='Assistant Professor')
    cabin_number = models.CharField(max_length=40)
    block = models.CharField(max_length=60, default='A-Block')
    status = models.CharField(max_length=20, choices=CabinStatus.choices, default=CabinStatus.AVAILABLE)
    office_hours = models.CharField(max_length=100, blank=True, default='10:00 AM - 04:00 PM')
    note = models.CharField(max_length=200, blank=True, default='')
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['block', 'name']


class DoubtPost(models.Model):
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='doubt_posts'
    )
    subject = models.CharField(max_length=120)
    course = models.CharField(max_length=100, blank=True, default='B.Tech CSE')
    title = models.CharField(max_length=200)
    description = models.TextField()
    is_resolved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['is_resolved', '-created_at']


class DoubtReply(models.Model):
    doubt = models.ForeignKey(DoubtPost, on_delete=models.CASCADE, related_name='replies')
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='doubt_replies'
    )
    body = models.TextField()
    is_helpful = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_helpful', 'created_at']


class LostFoundItem(models.Model):
    class ItemType(models.TextChoices):
        LOST = 'lost', 'Lost'
        FOUND = 'found', 'Found'

    class ItemStatus(models.TextChoices):
        OPEN = 'open', 'Open'
        CLAIMED = 'claimed', 'Claim Requested'
        HANDED_OVER = 'handed_over', 'Verified Handover'

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='lost_found_items'
    )
    item_type = models.CharField(max_length=10, choices=ItemType.choices, default=ItemType.FOUND)
    title = models.CharField(max_length=160)
    description = models.TextField(blank=True, default='')
    photo = models.ImageField(upload_to='lost_found/', null=True, blank=True)
    ai_tags = models.CharField(max_length=300, blank=True, default='')
    block = models.CharField(max_length=80, blank=True, default='A-Block')
    location_detail = models.CharField(max_length=160, blank=True, default='')
    status = models.CharField(max_length=20, choices=ItemStatus.choices, default=ItemStatus.OPEN)
    handed_over_to = models.CharField(max_length=160, blank=True, default='')
    handed_over_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class AttendanceSession(models.Model):
    faculty = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='attendance_sessions'
    )
    course_code = models.CharField(max_length=32)
    course_name = models.CharField(max_length=160)
    room_number = models.CharField(max_length=40, blank=True, default='')
    secret_key = models.CharField(max_length=64)
    sonic_enabled = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']


class AttendanceCheckIn(models.Model):
    session = models.ForeignKey(AttendanceSession, on_delete=models.CASCADE, related_name='checkins')
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='attendance_checkins'
    )
    device_hash = models.CharField(max_length=128)
    sonic_verified = models.BooleanField(default=False)
    biometric_verified = models.BooleanField(default=False)
    checked_in_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [('session', 'student'), ('session', 'device_hash')]
        ordering = ['-checked_in_at']
