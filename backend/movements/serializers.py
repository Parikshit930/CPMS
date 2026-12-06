from rest_framework import serializers
from users.models import User
from .models import MovementAuditLog, MovementNotification, MovementRequest, MovementVisitRecord


class MovementAuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = MovementAuditLog
        fields = ['id', 'action', 'note', 'actor_name', 'timestamp']

    def get_actor_name(self, obj):
        return obj.actor.full_name if obj.actor else 'System'


class MovementVisitRecordSerializer(serializers.ModelSerializer):
    verified_by_name = serializers.SerializerMethodField()
    department_name = serializers.SerializerMethodField()

    class Meta:
        model = MovementVisitRecord
        fields = ['id', 'status', 'verified_by_name', 'department_name', 'destination_location', 'verified_at', 'notes']

    def get_verified_by_name(self, obj):
        return obj.verified_by.full_name if obj.verified_by else ''

    def get_department_name(self, obj):
        return obj.department.name if obj.department else ''


class MovementNotificationSerializer(serializers.ModelSerializer):
    request_id = serializers.CharField(source='movement.request_id', read_only=True)
    movement_status = serializers.CharField(source='movement.status', read_only=True)
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = MovementNotification
        fields = [
            'id', 'movement', 'request_id', 'movement_status',
            'title', 'message', 'actor_name', 'is_read', 'created_at',
        ]

    def get_actor_name(self, obj):
        return obj.actor.full_name if obj.actor else 'System'


class MovementRequestSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.full_name', read_only=True)
    student_email = serializers.EmailField(source='student.email', read_only=True)
    current_lecturer_name = serializers.CharField(source='current_lecturer.full_name', read_only=True)
    requested_faculty_name = serializers.CharField(source='requested_faculty.full_name', read_only=True)
    destination_department_name = serializers.SerializerMethodField()
    faculty_decision_by_name = serializers.SerializerMethodField()
    lecturer_decision_by_name = serializers.SerializerMethodField()
    arrival_verified_by_name = serializers.SerializerMethodField()
    return_confirmed_by_name = serializers.SerializerMethodField()
    has_arrival_photo = serializers.SerializerMethodField()
    arrival_photo_url = serializers.SerializerMethodField()
    is_overdue = serializers.BooleanField(read_only=True)
    visit_record = MovementVisitRecordSerializer(read_only=True)
    audit_logs = MovementAuditLogSerializer(many=True, read_only=True)

    class Meta:
        model = MovementRequest
        fields = [
            'id', 'request_id',
            'student', 'student_name', 'student_email', 'student_roll_number',
            'current_lecturer', 'current_lecturer_name',
            'requested_faculty', 'requested_faculty_name',
            'destination_department', 'destination_department_name', 'destination_location',
            'reason', 'status', 'is_overdue',
            'faculty_decision_by_name', 'faculty_decision_at', 'faculty_decision_note',
            'lecturer_decision_by_name', 'lecturer_decision_at', 'lecturer_decision_note',
            'pass_code', 'pass_issued_at', 'pass_expires_at',
            'has_arrival_photo', 'arrival_photo_url', 'arrival_submitted_at',
            'arrival_verified_by_name', 'arrival_verified_at', 'arrival_verification_note',
            'return_requested_at', 'return_confirmed_by_name', 'return_confirmed_at', 'return_note',
            'visit_record', 'audit_logs',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def get_destination_department_name(self, obj):
        return obj.destination_department.name if obj.destination_department else ''

    def get_faculty_decision_by_name(self, obj):
        return obj.faculty_decision_by.full_name if obj.faculty_decision_by else ''

    def get_lecturer_decision_by_name(self, obj):
        return obj.lecturer_decision_by.full_name if obj.lecturer_decision_by else ''

    def get_arrival_verified_by_name(self, obj):
        return obj.arrival_verified_by.full_name if obj.arrival_verified_by else ''

    def get_return_confirmed_by_name(self, obj):
        return obj.return_confirmed_by.full_name if obj.return_confirmed_by else ''

    def get_has_arrival_photo(self, obj):
        return bool(obj.arrival_photo)

    def get_arrival_photo_url(self, obj):
        if not obj.arrival_photo:
            return ''
        return f'/api/movements/{obj.id}/arrival-photo/'


class MovementCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = MovementRequest
        fields = [
            'current_lecturer',
            'requested_faculty',
            'destination_department',
            'destination_location',
            'reason',
        ]

    def validate_current_lecturer(self, value):
        if not value.is_active or value.role not in (User.Role.DEPT_ADMIN, User.Role.SUPER_ADMIN):
            raise serializers.ValidationError('Selected current lecturer must be an active faculty/staff member.')
        return value

    def validate_requested_faculty(self, value):
        if not value.is_active or value.role not in (User.Role.DEPT_ADMIN, User.Role.SUPER_ADMIN):
            raise serializers.ValidationError('Selected faculty member must be an active faculty/staff member.')
        return value

    def validate(self, attrs):
        reason = (attrs.get('reason') or '').strip()
        if len(reason) < 5:
            raise serializers.ValidationError({'reason': 'Please provide a clear reason (at least 5 characters).'})
        if attrs['current_lecturer'].id == attrs['requested_faculty'].id:
            raise serializers.ValidationError({
                'requested_faculty': 'Requested faculty and current lecturer cannot be the same person.'
            })
        attrs['reason'] = reason
        attrs['destination_location'] = (attrs.get('destination_location') or '').strip()
        return attrs
