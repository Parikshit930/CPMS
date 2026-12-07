from rest_framework import serializers
from .models import (
    CampusRoom,
    DoubtPost,
    DoubtReply,
    FacultyCabin,
    LostFoundItem,
    PersonalTimetableSlot,
    StudentCourseAttendance,
    StudyResource,
)


class StudentCourseAttendanceSerializer(serializers.ModelSerializer):
    percentage = serializers.FloatField(read_only=True)
    safe_bunk = serializers.IntegerField(read_only=True)
    needed_to_attend = serializers.IntegerField(read_only=True)
    health_message = serializers.SerializerMethodField()

    class Meta:
        model = StudentCourseAttendance
        fields = [
            'id', 'course_code', 'course_name', 'faculty_name',
            'total_classes', 'attended_classes', 'target_percent',
            'percentage', 'safe_bunk', 'needed_to_attend', 'health_message',
            'updated_at',
        ]
        read_only_fields = ['id', 'updated_at']

    def get_health_message(self, obj):
        if obj.total_classes <= 0:
            return 'No classes logged yet'
        if obj.percentage >= obj.target_percent:
            if obj.safe_bunk > 0:
                return f"Safe: can miss {obj.safe_bunk} {'class' if obj.safe_bunk == 1 else 'classes'}"
            return f"On edge: attend next class to stay >= {obj.target_percent}%"
        return f"⚠️ Attend next {obj.needed_to_attend} {'class' if obj.needed_to_attend == 1 else 'classes'} to reach {obj.target_percent}%"


class PersonalTimetableSlotSerializer(serializers.ModelSerializer):
    start_time_str = serializers.SerializerMethodField()
    end_time_str = serializers.SerializerMethodField()

    class Meta:
        model = PersonalTimetableSlot
        fields = [
            'id', 'day_of_week', 'start_time', 'end_time',
            'start_time_str', 'end_time_str',
            'course_code', 'course_name', 'room_number', 'faculty_name',
        ]
        read_only_fields = ['id']

    def get_start_time_str(self, obj):
        return obj.start_time.strftime('%H:%M')

    def get_end_time_str(self, obj):
        return obj.end_time.strftime('%H:%M')


class StudyResourceSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.CharField(source='uploaded_by.full_name', read_only=True)
    uploaded_by_role = serializers.CharField(source='uploaded_by.role', read_only=True)
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = StudyResource
        fields = [
            'id', 'title', 'resource_type', 'course', 'semester', 'subject',
            'year', 'file', 'file_url', 'external_url', 'content_text',
            'uploaded_by', 'uploaded_by_name', 'uploaded_by_role',
            'is_verified', 'downloads_count', 'created_at',
        ]
        read_only_fields = ['id', 'uploaded_by', 'is_verified', 'downloads_count', 'created_at']

    def get_file_url(self, obj):
        if not obj.file:
            return ''
        req = self.context.get('request')
        url = obj.file.url
        return req.build_absolute_uri(url) if req else url


class FacultyCabinSerializer(serializers.ModelSerializer):
    class Meta:
        model = FacultyCabin
        fields = [
            'id', 'name', 'department', 'designation', 'cabin_number',
            'block', 'status', 'office_hours', 'note', 'updated_at',
        ]
        read_only_fields = ['id', 'updated_at']


class DoubtReplySerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source='author.full_name', read_only=True)
    author_avatar = serializers.CharField(source='author.avatar_url', read_only=True)
    author_role = serializers.CharField(source='author.role', read_only=True)

    class Meta:
        model = DoubtReply
        fields = [
            'id', 'doubt', 'author', 'author_name', 'author_avatar',
            'author_role', 'body', 'is_helpful', 'created_at',
        ]
        read_only_fields = ['id', 'doubt', 'author', 'is_helpful', 'created_at']


class DoubtPostSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source='author.full_name', read_only=True)
    author_avatar = serializers.CharField(source='author.avatar_url', read_only=True)
    replies = DoubtReplySerializer(many=True, read_only=True)
    replies_count = serializers.IntegerField(source='replies.count', read_only=True)

    class Meta:
        model = DoubtPost
        fields = [
            'id', 'author', 'author_name', 'author_avatar',
            'subject', 'course', 'title', 'description',
            'is_resolved', 'replies_count', 'replies', 'created_at',
        ]
        read_only_fields = ['id', 'author', 'created_at']


class LostFoundItemSerializer(serializers.ModelSerializer):
    reporter_name = serializers.CharField(source='reporter.full_name', read_only=True)
    photo_url = serializers.SerializerMethodField()
    tags_list = serializers.SerializerMethodField()

    class Meta:
        model = LostFoundItem
        fields = [
            'id', 'reporter', 'reporter_name', 'item_type', 'title',
            'description', 'photo', 'photo_url', 'ai_tags', 'tags_list',
            'block', 'location_detail', 'status', 'handed_over_to',
            'handed_over_at', 'created_at',
        ]
        read_only_fields = ['id', 'reporter', 'ai_tags', 'handed_over_at', 'created_at']

    def get_photo_url(self, obj):
        if not obj.photo:
            return ''
        req = self.context.get('request')
        url = obj.photo.url
        return req.build_absolute_uri(url) if req else url

    def get_tags_list(self, obj):
        return [t.strip() for t in (obj.ai_tags or '').split(',') if t.strip()]
