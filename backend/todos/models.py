from django.conf import settings
from django.db import models
from django.utils import timezone


class StudentTask(models.Model):
    class Category(models.TextChoices):
        STUDY = 'study', 'Study'
        ASSIGNMENT = 'assignment', 'Assignment'
        CAMPUS = 'campus', 'Campus'
        PERSONAL = 'personal', 'Personal'

    class Priority(models.TextChoices):
        LOW = 'low', 'Low'
        MEDIUM = 'medium', 'Medium'
        HIGH = 'high', 'High'

    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='student_tasks',
    )
    title = models.CharField(max_length=200)
    notes = models.TextField(blank=True, default='')
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.STUDY)
    priority = models.CharField(max_length=16, choices=Priority.choices, default=Priority.MEDIUM)
    due_date = models.DateField(default=timezone.localdate)
    reminder_at = models.DateTimeField(null=True, blank=True)
    is_completed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['is_completed', '-priority', 'due_date', '-created_at']
        indexes = [
            models.Index(fields=['student', 'due_date', 'is_completed']),
            models.Index(fields=['student', 'is_completed', '-completed_at']),
        ]

    def __str__(self):
        return f"{self.student_id}: {self.title} ({'done' if self.is_completed else 'todo'})"


class DailyQuoteClaim(models.Model):
    """Stores the unique daily gift-box motivational quote claimed by each student."""
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='daily_quote_claims',
    )
    claim_date = models.DateField(default=timezone.localdate)
    quote_index = models.PositiveIntegerField()
    quote_text = models.TextField()
    quote_author = models.CharField(max_length=120)
    claimed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [('student', 'claim_date')]
        ordering = ['-claim_date']
        indexes = [
            models.Index(fields=['student', 'quote_index']),
        ]

    def __str__(self):
        return f"{self.student_id} @ {self.claim_date} (#{self.quote_index})"


class CampusXPBonus(models.Model):
    """Tracks extra Leaderboard XP earned from AI Flashcards and helpful Doubt Board answers."""
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='xp_bonuses',
    )
    source = models.CharField(max_length=40)
    points = models.PositiveIntegerField(default=0)
    reference_key = models.CharField(max_length=120, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['student', 'source']),
            models.Index(fields=['student', 'reference_key']),
        ]

    def __str__(self):
        return f"{self.student_id} +{self.points} ({self.source})"
