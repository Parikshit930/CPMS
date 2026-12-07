import secrets
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import Department

User = get_user_model()


class DepartmentSerializer(serializers.ModelSerializer):
    users_count = serializers.SerializerMethodField()
    students_count = serializers.SerializerMethodField()
    staff_count = serializers.SerializerMethodField()
    complaints_count = serializers.SerializerMethodField()
    open_complaints_count = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = [
            'id', 'name', 'SLA_days', 'active',
            'users_count', 'students_count', 'staff_count',
            'complaints_count', 'open_complaints_count',
            'created_at', 'updated_at',
        ]

    def get_users_count(self, obj):
        return obj.users.filter(is_active=True).count()

    def get_students_count(self, obj):
        return obj.users.filter(is_active=True, role='student').count()

    def get_staff_count(self, obj):
        return obj.users.filter(is_active=True, role__in=['dept_admin', 'super_admin']).count()

    def get_complaints_count(self, obj):
        return obj.assigned_complaints.count()

    def get_open_complaints_count(self, obj):
        return obj.assigned_complaints.filter(status__in=['pending', 'in_progress', 'escalated']).count()


class UserSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    has_password = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'email', 'full_name', 'role', 'student_id', 'course', 'year',
            'department', 'department_name', 'auth_provider', 'avatar_url',
            'is_email_verified', 'two_factor_enabled', 'has_password', 'is_active', 'date_joined',
        ]
        read_only_fields = [
            'id', 'email', 'role', 'department', 'auth_provider', 'avatar_url',
            'is_email_verified', 'two_factor_enabled', 'has_password', 'is_active', 'date_joined',
        ]

    def get_has_password(self, obj):
        return obj.has_usable_password()

    def get_avatar_url(self, obj):
        return obj.avatar_data or obj.avatar_url or ''


class ProfileUpdateSerializer(serializers.ModelSerializer):
    """Safe serializer for /auth/me/update/ — prevents role/department/is_active escalation."""

    class Meta:
        model = User
        fields = ['full_name', 'student_id', 'course', 'year']

    def validate_full_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Full name must be at least 2 characters.')
        return cleaned

    def update(self, instance, validated_data):
        if instance.role != User.Role.STUDENT:
            # Admins only update their display name here
            for field in ('student_id', 'course', 'year'):
                validated_data.pop(field, None)
        return super().update(instance, validated_data)


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, required=False, allow_blank=True, default='')
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = self.context['request'].user
        if user.has_usable_password():
            if not data.get('old_password'):
                raise serializers.ValidationError({'old_password': 'Current password is required.'})
            if not user.check_password(data['old_password']):
                raise serializers.ValidationError({'old_password': 'Current password is incorrect.'})
        if data['new_password'] != data['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        validate_password(data['new_password'], user=user)
        return data


class StudentRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    student_id = serializers.CharField(required=False, allow_blank=True, default='')
    course = serializers.CharField(required=False, allow_blank=True, default='')
    year = serializers.CharField(required=False, allow_blank=True, default='')
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.filter(active=True),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = User
        fields = [
            'email', 'full_name', 'password', 'password_confirm',
            'student_id', 'course', 'year', 'department',
        ]

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})
        validate_password(data['password'])
        data.pop('password_confirm')
        return data

    def create(self, validated_data):
        validated_data['role'] = User.Role.STUDENT
        validated_data['is_email_verified'] = True
        return User.objects.create_user(**validated_data)


class UserMinSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'full_name', 'role', 'department',
            'department_name', 'is_active', 'date_joined',
        ]


class AdminUserManageSerializer(serializers.ModelSerializer):
    """Super Admin serializer for managing user roles, departments, and activation."""
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'full_name', 'role', 'department',
            'department_name', 'is_active', 'date_joined',
        ]
        read_only_fields = ['id', 'email', 'date_joined']

    def validate(self, data):
        role = data.get('role', getattr(self.instance, 'role', None))
        department = data.get('department', getattr(self.instance, 'department', None))
        if role == User.Role.DEPT_ADMIN and not department:
            raise serializers.ValidationError({'department': 'Department is required for Dept Admin.'})
        return data


class AdminRegisterSerializer(serializers.ModelSerializer):
    """Registration for department admins (guarded by ADMIN_REGISTRATION_CODE)."""
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.filter(active=True),
        required=True,
    )
    registration_code = serializers.CharField(required=False, allow_blank=True, default='')

    class Meta:
        model = User
        fields = ['email', 'full_name', 'password', 'password_confirm', 'department', 'registration_code']

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})
        validate_password(data['password'])
        data.pop('password_confirm')

        req_code = (getattr(settings, 'ADMIN_REGISTRATION_CODE', '') or '').strip()
        allow_open = getattr(settings, 'ALLOW_OPEN_ADMIN_SIGNUP', False)
        provided_code = (data.pop('registration_code', '') or '').strip()

        if req_code:
            if not secrets.compare_digest(provided_code.encode('utf-8'), req_code.encode('utf-8')):
                raise serializers.ValidationError({
                    'registration_code': 'Invalid registration code. Contact your Super Admin.'
                })
        elif not allow_open:
            raise serializers.ValidationError({
                'registration_code': (
                    'Public staff self-registration is disabled without a registration code. '
                    'Ask your Super Admin to create your account or configure ADMIN_REGISTRATION_CODE.'
                )
            })
        return data

    def create(self, validated_data):
        password = validated_data.pop('password')
        validated_data['role'] = User.Role.DEPT_ADMIN
        validated_data['is_email_verified'] = True
        return User.objects.create_user(password=password, **validated_data)


class AdminCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.filter(active=True),
        required=False,
        allow_null=True,
    )
    role = serializers.ChoiceField(
        choices=[User.Role.DEPT_ADMIN, User.Role.SUPER_ADMIN],
        default=User.Role.DEPT_ADMIN,
    )

    class Meta:
        model = User
        fields = ['email', 'full_name', 'password', 'password_confirm', 'department', 'role']

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('User with this email already exists.')
        return normalized

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})
        validate_password(data['password'])
        data.pop('password_confirm')
        role = data.get('role', User.Role.DEPT_ADMIN)
        if role == User.Role.DEPT_ADMIN and not data.get('department'):
            raise serializers.ValidationError({'department': 'Department is required for Dept Admin.'})
        return data

    def create(self, validated_data):
        password = validated_data.pop('password')
        validated_data['is_email_verified'] = True
        return User.objects.create_user(password=password, **validated_data)
