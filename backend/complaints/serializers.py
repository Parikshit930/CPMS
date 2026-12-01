from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import serializers
from users.models import Department
from .models import Category, Complaint, ComplaintAttachment, ComplaintTimeline, Feedback

User = get_user_model()


class CategorySerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = Category
        fields = [
            'id', 'name', 'department', 'department_name',
            'default_priority', 'active', 'created_at', 'updated_at',
        ]


class ComplaintAttachmentSerializer(serializers.ModelSerializer):
    filename = serializers.SerializerMethodField()

    class Meta:
        model = ComplaintAttachment
        fields = ['id', 'file', 'filename', 'uploaded_at']
        read_only_fields = ['uploaded_at']

    def get_filename(self, obj):
        return obj.file.name.split('/')[-1] if obj.file else ''


class ComplaintTimelineSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = ComplaintTimeline
        fields = ['id', 'action', 'actor', 'actor_name', 'timestamp', 'note']
        read_only_fields = ['timestamp']

    def get_actor_name(self, obj):
        if obj.complaint.is_anonymous and obj.actor_id == obj.complaint.student_id:
            req = self.context.get('request')
            if req and req.user.is_authenticated and req.user.role != 'student':
                return 'Anonymous Student'
        return obj.actor.full_name if obj.actor else 'System'


class FeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feedback
        fields = ['id', 'complaint', 'rating', 'comment', 'created_at']
        read_only_fields = ['complaint', 'created_at']


def _apply_ml_predictions(complaint: Complaint):
    """Run ML triage on a complaint instance and populate ml_* fields."""
    try:
        from ml_engine.service import predict_complaint
        pred = predict_complaint(
            title=complaint.title,
            description=complaint.description,
            category_id=complaint.category_id,
            priority=complaint.priority,
            exclude_complaint_id=complaint.id,
        )
        if not pred:
            return
        if pred.get('predicted_category_id'):
            complaint.ml_predicted_category_id = pred['predicted_category_id']
        complaint.ml_predicted_priority = pred.get('predicted_priority', '')
        complaint.ml_category_confidence = pred.get('category_confidence')
        complaint.ml_priority_confidence = pred.get('priority_confidence')
        complaint.ml_estimated_hours = pred.get('estimated_resolution_hours')
        complaint.ml_sentiment_score = pred.get('sentiment_score')
        complaint.ml_escalation_risk = pred.get('escalation_risk')
        complaint.ml_keywords = pred.get('xai_keywords', [])
    except Exception:
        # Never block complaint submission if ML inference encounters an error
        pass


class ComplaintListSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    student = serializers.SerializerMethodField()
    student_name = serializers.SerializerMethodField()
    assigned_department_name = serializers.CharField(
        source='assigned_department.name', read_only=True
    )
    assigned_admin_name = serializers.CharField(
        source='assigned_admin.full_name', read_only=True
    )
    ml_predicted_category_name = serializers.CharField(
        source='ml_predicted_category.name', read_only=True
    )
    sla_days = serializers.IntegerField(source='assigned_department.SLA_days', read_only=True)

    class Meta:
        model = Complaint
        fields = [
            'id', 'complaint_id', 'student', 'student_name', 'category', 'category_name',
            'sub_category', 'title', 'priority', 'status', 'is_anonymous',
            'assigned_department', 'assigned_department_name', 'sla_days',
            'assigned_admin', 'assigned_admin_name',
            'ml_predicted_category', 'ml_predicted_category_name',
            'ml_predicted_priority', 'ml_category_confidence', 'ml_priority_confidence',
            'ml_estimated_hours', 'ml_sentiment_score', 'ml_escalation_risk',
            'resolved_at', 'created_at', 'updated_at',
        ]

    def get_student(self, obj):
        if obj.is_anonymous:
            req = self.context.get('request')
            if req and req.user.is_authenticated and req.user.id == obj.student_id:
                return obj.student_id
            return None
        return obj.student_id

    def get_student_name(self, obj):
        if obj.is_anonymous:
            return 'Anonymous'
        return obj.student.full_name


class ComplaintDetailSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    department_name = serializers.CharField(
        source='category.department.name', read_only=True
    )
    student = serializers.SerializerMethodField()
    student_name = serializers.SerializerMethodField()
    assigned_department_name = serializers.CharField(
        source='assigned_department.name', read_only=True
    )
    assigned_admin_name = serializers.CharField(
        source='assigned_admin.full_name', read_only=True
    )
    sla_days = serializers.IntegerField(source='assigned_department.SLA_days', read_only=True)
    ml_predicted_category_name = serializers.CharField(
        source='ml_predicted_category.name', read_only=True
    )
    ml_predicted_department_name = serializers.CharField(
        source='ml_predicted_category.department.name', read_only=True
    )
    attachments = ComplaintAttachmentSerializer(many=True, read_only=True)
    timeline = ComplaintTimelineSerializer(many=True, read_only=True)
    feedback = FeedbackSerializer(read_only=True)
    similar_complaints = serializers.SerializerMethodField()

    class Meta:
        model = Complaint
        fields = [
            'id', 'complaint_id', 'student', 'student_name', 'category', 'category_name',
            'department_name', 'sub_category', 'title', 'description', 'priority',
            'status', 'is_anonymous', 'assigned_department', 'assigned_department_name',
            'sla_days', 'assigned_admin', 'assigned_admin_name',
            'ml_predicted_category', 'ml_predicted_category_name',
            'ml_predicted_department_name',
            'ml_predicted_priority', 'ml_category_confidence', 'ml_priority_confidence',
            'ml_estimated_hours', 'ml_sentiment_score', 'ml_escalation_risk', 'ml_keywords',
            'similar_complaints',
            'attachments', 'timeline', 'feedback',
            'resolved_at', 'created_at', 'updated_at',
        ]

    def get_student(self, obj):
        if obj.is_anonymous:
            req = self.context.get('request')
            if req and req.user.is_authenticated and req.user.id == obj.student_id:
                return obj.student_id
            return None
        return obj.student_id

    def get_student_name(self, obj):
        if obj.is_anonymous:
            return 'Anonymous'
        return obj.student.full_name

    def get_similar_complaints(self, obj):
        req = self.context.get('request')
        user = req.user if req and req.user.is_authenticated else None
        if not user:
            return []
        try:
            from ml_engine.service import _find_similar_complaints, ensure_models_loaded
            cache = ensure_models_loaded()
            return _find_similar_complaints(
                f"{obj.title}. {obj.description}",
                cache['cat_model'],
                user=user,
                exclude_complaint_id=obj.id,
                limit=3,
            )
        except Exception:
            return []


class ComplaintCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Complaint
        fields = [
            'id', 'complaint_id', 'category', 'sub_category', 'title', 'description',
            'priority', 'is_anonymous',
        ]
        read_only_fields = ['id', 'complaint_id']

    def validate_title(self, value):
        cleaned = value.strip()
        if len(cleaned) < 5:
            raise serializers.ValidationError('Title must be at least 5 characters.')
        return cleaned

    def validate_description(self, value):
        cleaned = value.strip()
        if len(cleaned) < 10:
            raise serializers.ValidationError('Description must be at least 10 characters.')
        return cleaned

    def create(self, validated_data):
        request = self.context['request']
        validated_data['student'] = request.user
        category = validated_data['category']
        validated_data['assigned_department'] = category.department
        if not validated_data.get('priority'):
            validated_data['priority'] = category.default_priority

        complaint = Complaint(**validated_data)
        _apply_ml_predictions(complaint)
        complaint.save()

        ComplaintTimeline.objects.create(
            complaint=complaint,
            action='Complaint created',
            actor=request.user,
            note='Complaint submitted by student and triaged by ML engine.',
        )
        return complaint


class ComplaintUpdateStatusSerializer(serializers.ModelSerializer):
    note = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Complaint
        fields = ['status', 'priority', 'assigned_department', 'assigned_admin', 'note']

    def validate_assigned_admin(self, value):
        if value is not None:
            if not value.is_active or value.role not in (User.Role.DEPT_ADMIN, User.Role.SUPER_ADMIN):
                raise serializers.ValidationError('Assigned user must be an active administrator.')
        return value

    def update(self, instance, validated_data):
        user = self.context['request'].user
        note = (validated_data.pop('note', '') or '').strip()

        old_status = instance.status
        old_dept = instance.assigned_department_id
        old_admin = instance.assigned_admin_id
        new_status = validated_data.get('status', instance.status)

        instance.status = new_status
        if 'priority' in validated_data:
            instance.priority = validated_data['priority']
        if 'assigned_department' in validated_data:
            # Dept admins cannot transfer complaints outside unless Super Admin, or allow controlled transfer
            instance.assigned_department = validated_data['assigned_department']
        if 'assigned_admin' in validated_data:
            instance.assigned_admin = validated_data['assigned_admin']

        if new_status in ('resolved', 'closed') and not instance.resolved_at:
            instance.resolved_at = timezone.now()
        elif new_status in ('pending', 'in_progress', 'escalated'):
            instance.resolved_at = None

        instance.save()

        if new_status != old_status:
            ComplaintTimeline.objects.create(
                complaint=instance,
                action=f'Status changed: {old_status} → {new_status}',
                actor=user,
                note=note or f'Status updated to {new_status}.',
            )
        elif note:
            ComplaintTimeline.objects.create(
                complaint=instance,
                action='Admin update note',
                actor=user,
                note=note,
            )

        if 'assigned_department' in validated_data and instance.assigned_department_id != old_dept:
            dept_name = instance.assigned_department.name if instance.assigned_department else 'Unassigned'
            ComplaintTimeline.objects.create(
                complaint=instance,
                action='Department reassigned',
                actor=user,
                note=f'Reassigned to {dept_name}.',
            )

        if 'assigned_admin' in validated_data and instance.assigned_admin_id != old_admin and instance.assigned_admin:
            ComplaintTimeline.objects.create(
                complaint=instance,
                action='Assigned to admin',
                actor=user,
                note=f"Assigned to {instance.assigned_admin.full_name}.",
            )
        return instance
