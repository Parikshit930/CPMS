from rest_framework import serializers
from .models import StudentTask


class StudentTaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentTask
        fields = [
            'id',
            'title',
            'notes',
            'category',
            'priority',
            'due_date',
            'reminder_at',
            'is_completed',
            'completed_at',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'is_completed', 'completed_at', 'created_at', 'updated_at']

    def validate_title(self, value):
        cleaned = (value or '').strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Task title must be at least 2 characters.')
        return cleaned
