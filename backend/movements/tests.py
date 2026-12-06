from datetime import timedelta
from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import Department, User
from .models import MovementNotification, MovementRequest, MovementVisitRecord


def _make_test_image(name='arrival.jpg'):
    buf = BytesIO()
    img = Image.new('RGB', (120, 120), color=(92, 22, 46))
    img.save(buf, format='JPEG')
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type='image/jpeg')


class MovementWorkflowAndSecurityTests(APITestCase):
    def setUp(self):
        self.dept_cs = Department.objects.create(name='Computer Science', SLA_days=2, active=True)
        self.dept_admin_office = Department.objects.create(name='Dean Office', SLA_days=2, active=True)

        self.student = User.objects.create_user(
            email='stu.move@krmu.edu.in',
            full_name='Aarav Sharma',
            password='StrongPassword!234',
            role=User.Role.STUDENT,
            student_id='2401010042',
            is_email_verified=True,
        )
        self.lecturer = User.objects.create_user(
            email='lecturer@krmu.edu.in',
            full_name='Prof. Mehta',
            password='StrongPassword!234',
            role=User.Role.DEPT_ADMIN,
            department=self.dept_cs,
            is_email_verified=True,
        )
        self.dest_faculty = User.objects.create_user(
            email='dean.faculty@krmu.edu.in',
            full_name='Dr. Verma',
            password='StrongPassword!234',
            role=User.Role.DEPT_ADMIN,
            department=self.dept_admin_office,
            is_email_verified=True,
        )
        self.other_faculty = User.objects.create_user(
            email='other.faculty@krmu.edu.in',
            full_name='Dr. Rao',
            password='StrongPassword!234',
            role=User.Role.DEPT_ADMIN,
            department=self.dept_cs,
            is_email_verified=True,
        )
        self.super_admin = User.objects.create_user(
            email='super.move@krmu.edu.in',
            full_name='Super Admin',
            password='StrongPassword!234',
            role=User.Role.SUPER_ADMIN,
            is_staff=True,
            is_superuser=True,
            is_email_verified=True,
        )

    def test_full_movement_workflow_and_security_guards(self):
        # 1. Student submits movement request
        self.client.force_authenticate(user=self.student)
        res = self.client.post(
            '/api/movements/create/',
            {
                'current_lecturer': self.lecturer.id,
                'requested_faculty': self.dest_faculty.id,
                'destination_department': self.dept_admin_office.id,
                'destination_location': 'Dean Office Room 204',
                'reason': 'Called for project review signature',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        mov_id = res.data['id']
        self.assertEqual(res.data['student_roll_number'], '2401010042')
        self.assertEqual(res.data['status'], MovementRequest.Status.PENDING_FACULTY)
        self.assertTrue(
            MovementNotification.objects.filter(recipient=self.dest_faculty, movement_id=mov_id).exists()
        )

        # Duplicate open request blocked
        dup = self.client.post(
            '/api/movements/create/',
            {
                'current_lecturer': self.lecturer.id,
                'requested_faculty': self.dest_faculty.id,
                'reason': 'Another duplicate request',
            },
            format='json',
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Student cannot approve own request or submit arrival before release
        self.assertEqual(
            self.client.post(f'/api/movements/{mov_id}/faculty-decision/', {'decision': 'approve'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                f'/api/movements/{mov_id}/arrival/',
                {'photo': _make_test_image()},
                format='multipart',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Unrelated faculty cannot approve
        self.client.force_authenticate(user=self.other_faculty)
        self.assertEqual(
            self.client.post(f'/api/movements/{mov_id}/faculty-decision/', {'decision': 'approve'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 2. Requested faculty approves -> student & current lecturer notified
        self.client.force_authenticate(user=self.dest_faculty)
        app_res = self.client.post(
            f'/api/movements/{mov_id}/faculty-decision/',
            {'decision': 'approve', 'note': 'Please send student now'},
            format='json',
        )
        self.assertEqual(app_res.status_code, status.HTTP_200_OK)
        self.assertEqual(app_res.data['status'], MovementRequest.Status.FACULTY_APPROVED)
        self.assertTrue(
            MovementNotification.objects.filter(recipient=self.lecturer, movement_id=mov_id).exists()
        )

        # 3. Current lecturer authorizes release -> digital pass issued
        self.client.force_authenticate(user=self.lecturer)
        rel_res = self.client.post(
            f'/api/movements/{mov_id}/lecturer-decision/',
            {'decision': 'authorize', 'pass_duration_minutes': 30},
            format='json',
        )
        self.assertEqual(rel_res.status_code, status.HTTP_200_OK)
        self.assertEqual(rel_res.data['status'], MovementRequest.Status.RELEASED)
        self.assertTrue(rel_res.data['pass_code'].startswith('PASS-'))
        self.assertIsNotNone(rel_res.data['pass_expires_at'])

        # 4. Student uploads arrival photograph
        self.client.force_authenticate(user=self.student)
        arr_res = self.client.post(
            f'/api/movements/{mov_id}/arrival/',
            {'photo': _make_test_image()},
            format='multipart',
        )
        self.assertEqual(arr_res.status_code, status.HTTP_200_OK)
        self.assertEqual(arr_res.data['status'], MovementRequest.Status.ARRIVED_PENDING)
        self.assertIsNotNone(arr_res.data['arrival_submitted_at'])

        # Restricted photo access check
        self.client.force_authenticate(user=self.other_faculty)
        self.assertEqual(
            self.client.get(f'/api/movements/{mov_id}/arrival-photo/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.client.force_authenticate(user=self.dest_faculty)
        self.assertEqual(
            self.client.get(f'/api/movements/{mov_id}/arrival-photo/').status_code,
            status.HTTP_200_OK,
        )

        # 5. Only destination faculty verifies arrival -> creates separate MovementVisitRecord
        self.client.force_authenticate(user=self.lecturer)
        self.assertEqual(
            self.client.post(f'/api/movements/{mov_id}/arrival-verify/', {'decision': 'verify'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.client.force_authenticate(user=self.dest_faculty)
        ver_res = self.client.post(
            f'/api/movements/{mov_id}/arrival-verify/',
            {'decision': 'verify', 'note': 'Signature completed'},
            format='json',
        )
        self.assertEqual(ver_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ver_res.data['status'], MovementRequest.Status.ARRIVAL_VERIFIED)
        self.assertTrue(
            MovementVisitRecord.objects.filter(movement_id=mov_id, status='verified').exists()
        )

        # 6. Student clicks RETURN TO CLASS -> original lecturer confirms
        self.client.force_authenticate(user=self.student)
        ret_req = self.client.post(f'/api/movements/{mov_id}/return-request/', {}, format='json')
        self.assertEqual(ret_req.status_code, status.HTTP_200_OK)
        self.assertEqual(ret_req.data['status'], MovementRequest.Status.RETURN_PENDING)

        # Unrelated faculty cannot confirm return
        self.client.force_authenticate(user=self.dest_faculty)
        self.assertEqual(
            self.client.post(f'/api/movements/{mov_id}/return-confirm/', {}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.lecturer)
        conf_res = self.client.post(
            f'/api/movements/{mov_id}/return-confirm/',
            {'note': 'Back in lecture'},
            format='json',
        )
        self.assertEqual(conf_res.status_code, status.HTTP_200_OK)
        self.assertEqual(conf_res.data['status'], MovementRequest.Status.COMPLETED)
        self.assertIsNotNone(conf_res.data['return_confirmed_at'])

        # 7. Admin analytics check
        self.client.force_authenticate(user=self.super_admin)
        stats = self.client.get('/api/movements/analytics/')
        self.assertEqual(stats.status_code, status.HTTP_200_OK)
        self.assertEqual(stats.data['completed'], 1)
        self.assertEqual(stats.data['verified_visits'], 1)
        self.assertEqual(stats.data['overdue'], 0)

        # Verify overdue flagging works when pass_expires_at is in the past
        mov = MovementRequest.objects.get(pk=mov_id)
        mov.status = MovementRequest.Status.RELEASED
        mov.pass_expires_at = timezone.now() - timedelta(minutes=10)
        mov.save()
        stats2 = self.client.get('/api/movements/analytics/')
        self.assertEqual(stats2.data['overdue'], 1)
