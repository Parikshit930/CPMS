from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Department

User = get_user_model()


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ['id', 'name', 'SLA_days', 'active', 'created_at', 'updated_at']


class UserSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'full_name', 'role', 'student_id', 'course', 'year',
            'department', 'department_name', 'is_active', 'date_joined'
        ]
        read_only_fields = ['id', 'date_joined']
        extra_kwargs = {'password': {'write_only': True, 'required': False}}

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        user = User.objects.create(**validated_data)
        if password:
            user.set_password(password)
            user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class StudentRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    student_id = serializers.CharField(required=False, allow_blank=True, default='')
    course = serializers.CharField(required=False, allow_blank=True, default='')
    year = serializers.CharField(required=False, allow_blank=True, default='')
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.filter(active=True),
        required=False,
        allow_null=True
    )

    class Meta:
        model = User
        fields = [
            'email', 'full_name', 'password', 'password_confirm',
            'student_id', 'course', 'year', 'department'
        ]

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})
        data.pop('password_confirm')
        return data

    def create(self, validated_data):
        validated_data['role'] = User.Role.STUDENT
        user = User.objects.create_user(**validated_data)
        return user


class UserMinSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'email', 'full_name', 'role']


class AdminRegisterSerializer(serializers.ModelSerializer):
    """Public registration for department admins."""
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.filter(active=True),
        required=True
    )
    registration_code = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ['email', 'full_name', 'password', 'password_confirm', 'department', 'registration_code']

    def validate(self, data):
        from django.conf import settings
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})
        data.pop('password_confirm')
        req_code = getattr(settings, 'ADMIN_REGISTRATION_CODE', '') or ''
        if req_code and data.get('registration_code', '').strip() != req_code:
            raise serializers.ValidationError({'registration_code': 'Invalid registration code. Contact your administrator.'})
        data.pop('registration_code', None)
        if User.objects.filter(email=data['email']).exists():
            raise serializers.ValidationError({'email': 'An account with this email already exists.'})
        return data

    def create(self, validated_data):
        password = validated_data.pop('password')
        validated_data['role'] = User.Role.DEPT_ADMIN
        user = User.objects.create_user(**validated_data)
        user.set_password(password)
        user.save()
        return user


class AdminCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.filter(active=True),
        required=False,
        allow_null=True
    )
    role = serializers.ChoiceField(
        choices=[User.Role.DEPT_ADMIN, User.Role.SUPER_ADMIN],
        default=User.Role.DEPT_ADMIN
    )

    class Meta:
        model = User
        fields = ['email', 'full_name', 'password', 'password_confirm', 'department', 'role']

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})
        data.pop('password_confirm')
        if User.objects.filter(email=data['email']).exists():
            raise serializers.ValidationError({'email': 'User with this email already exists.'})
        role = data.get('role', User.Role.DEPT_ADMIN)
        if role == User.Role.DEPT_ADMIN and not data.get('department'):
            raise serializers.ValidationError({'department': 'Department is required for Dept Admin.'})
        return data

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User.objects.create_user(**validated_data)
        user.set_password(password)
        user.save()
        return user
