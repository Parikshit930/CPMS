from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, Department


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ['name', 'SLA_days', 'active', 'created_at']
    list_filter = ['active']
    search_fields = ['name']


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = [
        'email', 'full_name', 'role', 'auth_provider',
        'is_email_verified', 'department', 'is_active', 'date_joined',
    ]
    list_filter = ['role', 'auth_provider', 'is_email_verified', 'is_active', 'department']
    search_fields = ['email', 'full_name', 'student_id', 'google_id']
    ordering = ['-date_joined']
    filter_horizontal = []
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        ('Personal', {'fields': ('full_name', 'student_id', 'course', 'year', 'department', 'avatar_url')}),
        ('Google OAuth', {'fields': ('auth_provider', 'google_id', 'is_email_verified')}),
        ('Role', {'fields': ('role',)}),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_superuser')}),
        ('Important dates', {'fields': ('last_login', 'date_joined')}),
    )
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'full_name', 'password1', 'password2', 'role'),
        }),
    )
