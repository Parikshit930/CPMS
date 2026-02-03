from django.contrib import admin
from .models import Category, Complaint, ComplaintAttachment, ComplaintTimeline, Feedback


class ComplaintTimelineInline(admin.TabularInline):
    model = ComplaintTimeline
    extra = 0
    readonly_fields = ['timestamp']


class ComplaintAttachmentInline(admin.TabularInline):
    model = ComplaintAttachment
    extra = 0


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ['name', 'department', 'default_priority', 'active', 'created_at']
    list_filter = ['active', 'department', 'default_priority']
    search_fields = ['name']


@admin.register(Complaint)
class ComplaintAdmin(admin.ModelAdmin):
    list_display = [
        'complaint_id', 'title', 'student', 'category', 'priority', 'status',
        'assigned_department', 'assigned_admin', 'created_at'
    ]
    list_filter = ['status', 'priority', 'category', 'assigned_department']
    search_fields = ['complaint_id', 'title', 'description']
    readonly_fields = ['complaint_id', 'created_at', 'updated_at']
    inlines = [ComplaintTimelineInline, ComplaintAttachmentInline]
    raw_id_fields = ['student', 'assigned_admin']


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ['complaint', 'rating', 'created_at']
    list_filter = ['rating']
