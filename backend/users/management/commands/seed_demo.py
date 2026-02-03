"""Seed initial system structure: departments and categories. No fake users or complaints."""
from django.core.management.base import BaseCommand
from django.db import transaction
from users.models import Department
from complaints.models import Category, Complaint, ComplaintTimeline, ComplaintAttachment, Feedback


class Command(BaseCommand):
    help = 'Create initial departments and categories. Run: python manage.py createsuperuser for first admin.'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Remove existing data (complaints, categories, departments) first')

    @transaction.atomic
    def handle(self, *args, **options):
        if options.get('reset'):
            self.stdout.write('Resetting structure...')
            Complaint.objects.all().delete()
            Category.objects.all().delete()
            Department.objects.all().delete()
            self.stdout.write(self.style.SUCCESS('Reset complete. All complaints, categories, and departments removed.'))

        # Departments - real college structure
        dept_data = [
            ('General Administration', 7),
            ('Hostel', 5),
            ('Academics', 10),
            ('Library', 5),
            ('Infrastructure', 3),
            ('Transport', 3),
            ('Finance', 5),
            ('IT Support', 2),
            ('Sports', 5),
        ]
        for name, sla in dept_data:
            dept, created = Department.objects.get_or_create(
                name=name,
                defaults={'SLA_days': sla, 'active': True}
            )
            if created:
                self.stdout.write(self.style.SUCCESS(f'Department: {dept.name}'))

        # Categories per department - real complaint types
        category_data = [
            ('General Administration', [('Infrastructure', 'medium'), ('Miscellaneous', 'low')]),
            ('Hostel', [('Maintenance', 'high'), ('Cleanliness', 'medium'), ('Mess', 'medium')]),
            ('Academics', [('Examinations', 'high'), ('Faculty', 'medium'), ('Study Material', 'medium')]),
            ('Library', [('Books', 'medium'), ('Facilities', 'medium'), ('Timings', 'low')]),
            ('Infrastructure', [('Electrical', 'high'), ('Furniture', 'medium'), ('Water', 'high')]),
            ('Transport', [('Bus Schedule', 'medium'), ('Bus Condition', 'high')]),
            ('Finance', [('Fees', 'high'), ('Scholarship', 'high'), ('Refunds', 'medium')]),
            ('IT Support', [('LMS', 'high'), ('WiFi', 'high'), ('Email', 'medium')]),
            ('Sports', [('Equipment', 'medium'), ('Facilities', 'medium')]),
        ]
        for dept_name, cats in category_data:
            try:
                dept = Department.objects.get(name=dept_name)
            except Department.DoesNotExist:
                continue
            for cat_name, priority in cats:
                _, created = Category.objects.get_or_create(
                    name=cat_name,
                    department=dept,
                    defaults={'default_priority': priority, 'active': True}
                )
                if created:
                    self.stdout.write(self.style.SUCCESS(f'Category: {cat_name} ({dept_name})'))

        self.stdout.write(self.style.SUCCESS('Done. Run: python manage.py createsuperuser (use email as username) for first super admin.'))
