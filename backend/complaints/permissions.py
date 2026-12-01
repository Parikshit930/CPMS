from rest_framework import permissions


class ComplaintStudentPermission(permissions.BasePermission):
    """Student can only access own complaints; dept_admin only their department's."""

    def has_object_permission(self, request, view, obj):
        if not request.user.is_authenticated or not request.user.is_active:
            return False
        if request.user.role == 'super_admin':
            return True
        if request.user.role == 'dept_admin':
            if not request.user.department_id:
                return False
            if obj.assigned_department_id == request.user.department_id:
                return True
            if obj.category and obj.category.department_id == request.user.department_id:
                return True
            return False
        if request.user.role == 'student':
            return obj.student_id == request.user.id
        return False


class ComplaintListPermission(permissions.BasePermission):
    """Filter is applied in view; this enforces authenticated active user."""

    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_active
