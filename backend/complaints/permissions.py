from rest_framework import permissions


class ComplaintStudentPermission(permissions.BasePermission):
    """Student can only access own complaints."""
    def has_object_permission(self, request, view, obj):
        if request.user.role == 'super_admin':
            return True
        if request.user.role == 'dept_admin':
            if obj.assigned_department and request.user.department_id == obj.assigned_department_id:
                return True
            if obj.category.department_id == request.user.department_id:
                return True
            return False
        if request.user.role == 'student':
            return obj.student_id == request.user.id
        return False


class ComplaintListPermission(permissions.BasePermission):
    """Filter is applied in view; this just allows authenticated."""
    def has_permission(self, request, view):
        return request.user.is_authenticated
