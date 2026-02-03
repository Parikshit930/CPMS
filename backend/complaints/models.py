from django.db import models
from django.conf import settings
from django.utils import timezone
from users.models import Department, User


class Category(models.Model):
    """Complaint category, linked to a department."""
    name = models.CharField(max_length=200)
    department = models.ForeignKey(
        Department, on_delete=models.CASCADE, related_name='categories'
    )
    default_priority = models.CharField(
        max_length=20,
        choices=[
            ('critical', 'Critical'),
            ('high', 'High'),
            ('medium', 'Medium'),
            ('low', 'Low'),
        ],
        default='medium'
    )
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']
        verbose_name_plural = 'Categories'

    def __str__(self):
        return f"{self.name} ({self.department.name})"


def complaint_upload_path(instance, filename):
    return f"complaints/{instance.complaint_id}/{filename}"


class Complaint(models.Model):
    class Priority(models.TextChoices):
        CRITICAL = 'critical', 'Critical'
        HIGH = 'high', 'High'
        MEDIUM = 'medium', 'Medium'
        LOW = 'low', 'Low'

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        IN_PROGRESS = 'in_progress', 'In Progress'
        RESOLVED = 'resolved', 'Resolved'
        CLOSED = 'closed', 'Closed'
        ESCALATED = 'escalated', 'Escalated'

    complaint_id = models.CharField(max_length=50, unique=True, editable=False)
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='complaints',
        limit_choices_to={'role': User.Role.STUDENT}
    )
    category = models.ForeignKey(
        Category, on_delete=models.PROTECT, related_name='complaints'
    )
    sub_category = models.CharField(max_length=200, blank=True)
    title = models.CharField(max_length=300)
    description = models.TextField()
    priority = models.CharField(
        max_length=20, choices=Priority.choices, default=Priority.MEDIUM
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    is_anonymous = models.BooleanField(default=False)
    assigned_department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_complaints'
    )
    assigned_admin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_complaints',
        limit_choices_to={'role__in': [User.Role.DEPT_ADMIN, User.Role.SUPER_ADMIN]}
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.complaint_id} - {self.title}"

    def save(self, *args, **kwargs):
        if not self.complaint_id:
            from django.db.models import Max
            year = timezone.now().year
            prefix = f"COMP-{year}-"
            last = Complaint.objects.filter(complaint_id__startswith=prefix).aggregate(
                Max('complaint_id')
            )['complaint_id__max']
            if last:
                num = int(last.split('-')[-1]) + 1
            else:
                num = 1
            self.complaint_id = f"{prefix}{num:04d}"
        super().save(*args, **kwargs)


class ComplaintAttachment(models.Model):
    """File attachments for complaints."""
    complaint = models.ForeignKey(
        Complaint, on_delete=models.CASCADE, related_name='attachments'
    )
    file = models.FileField(upload_to=complaint_upload_path)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.file.name


class ComplaintTimeline(models.Model):
    """Timeline entry for complaint status/action history."""
    complaint = models.ForeignKey(
        Complaint, on_delete=models.CASCADE, related_name='timeline'
    )
    action = models.CharField(max_length=100)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='timeline_actions'
    )
    timestamp = models.DateTimeField(auto_now_add=True)
    note = models.TextField(blank=True)

    class Meta:
        ordering = ['timestamp']

    def __str__(self):
        return f"{self.complaint.complaint_id} - {self.action} at {self.timestamp}"


class Feedback(models.Model):
    """Student feedback after complaint resolution."""
    complaint = models.OneToOneField(
        Complaint, on_delete=models.CASCADE, related_name='feedback'
    )
    rating = models.PositiveSmallIntegerField(
        choices=[(i, str(i)) for i in range(1, 6)],
        help_text='1-5 stars'
    )
    comment = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = 'Feedback'

    def __str__(self):
        return f"Feedback for {self.complaint.complaint_id} - {self.rating}/5"
