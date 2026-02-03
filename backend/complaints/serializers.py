from rest_framework import serializers
from django.contrib.auth import get_user_model
from users.models import Department
from users.serializers import UserMinSerializer, DepartmentSerializer
from .models import Category, Complaint, ComplaintAttachment, ComplaintTimeline, Feedback

User = get_user_model()


class CategorySerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = Category
        fields = [
            'id', 'name', 'department', 'department_name',
            'default_priority', 'active', 'created_at', 'updated_at'
        ]


class ComplaintAttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = ComplaintAttachment
        fields = ['id', 'file', 'uploaded_at']
        read_only_fields = ['uploaded_at']


class ComplaintTimelineSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source='actor.full_name', read_only=True)

    class Meta:
        model = ComplaintTimeline
        fields = ['id', 'action', 'actor', 'actor_name', 'timestamp', 'note']
        read_only_fields = ['timestamp']


class FeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feedback
        fields = ['id', 'complaint', 'rating', 'comment', 'created_at']
        read_only_fields = ['created_at']


class ComplaintListSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    student_name = serializers.SerializerMethodField()
    assigned_department_name = serializers.CharField(
        source='assigned_department.name', read_only=True
    )
    assigned_admin_name = serializers.CharField(
        source='assigned_admin.full_name', read_only=True
    )

    class Meta:
        model = Complaint
        fields = [
            'id', 'complaint_id', 'student', 'student_name', 'category', 'category_name',
            'sub_category', 'title', 'priority', 'status', 'is_anonymous',
            'assigned_department', 'assigned_department_name',
            'assigned_admin', 'assigned_admin_name',
            'created_at', 'updated_at'
        ]

    def get_student_name(self, obj):
        if obj.is_anonymous:
            return 'Anonymous'
        return obj.student.full_name


class ComplaintDetailSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    department_name = serializers.CharField(
        source='category.department.name', read_only=True
    )
    student_name = serializers.SerializerMethodField()
    assigned_department_name = serializers.CharField(
        source='assigned_department.name', read_only=True
    )
    assigned_admin_name = serializers.CharField(
        source='assigned_admin.full_name', read_only=True
    )
    attachments = ComplaintAttachmentSerializer(many=True, read_only=True)
    timeline = ComplaintTimelineSerializer(many=True, read_only=True)
    feedback = FeedbackSerializer(read_only=True)

    class Meta:
        model = Complaint
        fields = [
            'id', 'complaint_id', 'student', 'student_name', 'category', 'category_name',
            'department_name', 'sub_category', 'title', 'description', 'priority',
            'status', 'is_anonymous', 'assigned_department', 'assigned_department_name',
            'assigned_admin', 'assigned_admin_name', 'attachments', 'timeline',
            'feedback', 'created_at', 'updated_at'
        ]

    def get_student_name(self, obj):
        if obj.is_anonymous:
            return 'Anonymous'
        return obj.student.full_name


class ComplaintCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Complaint
        fields = [
            'id', 'complaint_id', 'category', 'sub_category', 'title', 'description',
            'priority', 'is_anonymous'
        ]
        read_only_fields = ['id', 'complaint_id']

    def create(self, validated_data):
        validated_data['student'] = self.context['request'].user
        category = validated_data['category']
        validated_data['assigned_department'] = category.department
        if not validated_data.get('priority'):
            validated_data['priority'] = category.default_priority
        complaint = super().create(validated_data)
        ComplaintTimeline.objects.create(
            complaint=complaint,
            action='Complaint created',
            actor=self.context['request'].user,
            note='Complaint submitted by student.'
        )
        return complaint


class ComplaintUpdateStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = Complaint
        fields = ['status', 'assigned_department', 'assigned_admin']

    def update(self, instance, validated_data):
        old_status = instance.status
        new_status = validated_data.get('status', instance.status)
        instance.status = new_status
        if 'assigned_department' in validated_data:
            instance.assigned_department = validated_data['assigned_department']
        if 'assigned_admin' in validated_data:
            instance.assigned_admin = validated_data['assigned_admin']
        instance.save()
        user = self.context['request'].user
        note = validated_data.get('note', '')
        if new_status != old_status:
            ComplaintTimeline.objects.create(
                complaint=instance,
                action=f'Status changed: {old_status} → {new_status}',
                actor=user,
                note=note or f'Status updated to {new_status}.'
            )
        if 'assigned_admin' in validated_data and validated_data['assigned_admin']:
            ComplaintTimeline.objects.create(
                complaint=instance,
                action='Assigned to admin',
                actor=user,
                note=f"Assigned to {instance.assigned_admin.full_name}."
            )
        return instance
