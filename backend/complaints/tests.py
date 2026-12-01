import re
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from complaints.models import Category, Complaint
from users.models import Department, EmailOTP

User = get_user_model()


class CpmsSecurityAndMlTests(APITestCase):
    def setUp(self):
        self.dept_it = Department.objects.create(name='IT Support', SLA_days=2, active=True)
        self.dept_hostel = Department.objects.create(name='Hostel', SLA_days=5, active=True)
        self.cat_wifi = Category.objects.create(
            name='WiFi', department=self.dept_it, default_priority='high', active=True
        )
        self.cat_mess = Category.objects.create(
            name='Mess', department=self.dept_hostel, default_priority='medium', active=True
        )

        self.student = User.objects.create_user(
            email='student@krmu.edu',
            full_name='Alice Student',
            password='StrongPassword!234',
            role=User.Role.STUDENT,
        )
        self.dept_admin = User.objects.create_user(
            email='itadmin@krmu.edu',
            full_name='IT Admin',
            password='StrongPassword!234',
            role=User.Role.DEPT_ADMIN,
            department=self.dept_it,
        )
        self.super_admin = User.objects.create_user(
            email='super@krmu.edu',
            full_name='Super Admin',
            password='StrongPassword!234',
            role=User.Role.SUPER_ADMIN,
            is_staff=True,
            is_superuser=True,
        )

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def test_profile_update_cannot_escalate_role(self):
        self._auth(self.student)
        res = self.client.patch(
            '/api/auth/me/update/',
            {'full_name': 'Alice Updated', 'role': 'super_admin', 'is_active': False},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.student.refresh_from_db()
        self.assertEqual(self.student.role, User.Role.STUDENT)
        self.assertEqual(self.student.full_name, 'Alice Updated')
        self.assertTrue(self.student.is_active)

    def test_forgot_password_does_not_leak_reset_link(self):
        res = self.client.post(
            '/api/auth/forgot-password/',
            {'email': self.super_admin.email},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertNotIn('reset_link', res.data)

    @override_settings(ADMIN_REGISTRATION_CODE='SECRET-99', ALLOW_OPEN_ADMIN_SIGNUP=False)
    def test_admin_register_requires_valid_code(self):
        bad = self.client.post(
            '/api/auth/register/admin/',
            {
                'email': 'rogue@krmu.edu',
                'full_name': 'Rogue Admin',
                'password': 'StrongPassword!234',
                'password_confirm': 'StrongPassword!234',
                'department': self.dept_it.id,
                'registration_code': 'WRONG',
            },
            format='json',
        )
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        good = self.client.post(
            '/api/auth/register/admin/',
            {
                'email': 'staff@krmu.edu',
                'full_name': 'Valid Staff',
                'password': 'StrongPassword!234',
                'password_confirm': 'StrongPassword!234',
                'department': self.dept_it.id,
                'registration_code': 'SECRET-99',
            },
            format='json',
        )
        self.assertEqual(good.status_code, status.HTTP_201_CREATED)

    def test_dept_admin_cannot_delete_department_or_view_other_dept_complaints(self):
        other_complaint = Complaint.objects.create(
            student=self.student,
            category=self.cat_mess,
            assigned_department=self.dept_hostel,
            title='Mess food cold',
            description='Dinner served cold in hostel mess hall.',
            priority='high',
        )
        self._auth(self.dept_admin)
        del_res = self.client.delete(f'/api/auth/departments/{self.dept_hostel.id}/')
        self.assertEqual(del_res.status_code, status.HTTP_403_FORBIDDEN)

        comp_res = self.client.get(f'/api/complaints/{other_complaint.id}/')
        self.assertEqual(comp_res.status_code, status.HTTP_404_NOT_FOUND)

    def test_student_complaint_creation_runs_ml_and_blocks_bad_attachments(self):
        self._auth(self.student)
        bad_file = SimpleUploadedFile('evil.html', b'<script>alert(1)</script>', content_type='text/html')
        bad_res = self.client.post(
            '/api/complaints/create/',
            {
                'category': self.cat_wifi.id,
                'title': 'WiFi router down in Block A',
                'description': 'Campus wireless network keeps dropping continuously in classroom.',
                'priority': 'high',
                'attachments': [bad_file],
            },
            format='multipart',
        )
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        good_res = self.client.post(
            '/api/complaints/create/',
            {
                'category': self.cat_wifi.id,
                'title': 'WiFi disconnecting repeatedly in Hostel Block A',
                'description': 'Eduroam WiFi router blinking red and zero internet before online exam.',
                'priority': 'high',
                'is_anonymous': True,
            },
            format='json',
        )
        self.assertEqual(good_res.status_code, status.HTTP_201_CREATED)
        self.assertIsNotNone(good_res.data.get('ml_category_confidence'))
        self.assertIsNotNone(good_res.data.get('ml_estimated_hours'))
        self.assertEqual(good_res.data.get('student_name'), 'Anonymous')

        # Admin sees masked student ID on anonymous complaint
        self._auth(self.dept_admin)
        admin_view = self.client.get(f"/api/complaints/{good_res.data['id']}/")
        self.assertEqual(admin_view.status_code, status.HTTP_200_OK)
        self.assertIsNone(admin_view.data['student'])
        self.assertEqual(admin_view.data['student_name'], 'Anonymous')

    def test_admin_update_saves_note_and_resolved_at(self):
        c = Complaint.objects.create(
            student=self.student,
            category=self.cat_wifi,
            assigned_department=self.dept_it,
            title='Slow WiFi in Lab',
            description='Download speed below 1 Mbps in Lab 204.',
            priority='medium',
        )
        self._auth(self.dept_admin)
        res = self.client.patch(
            f'/api/complaints/{c.id}/update/',
            {'status': 'resolved', 'note': 'Replaced faulty access point.'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        c.refresh_from_db()
        self.assertEqual(c.status, 'resolved')
        self.assertIsNotNone(c.resolved_at)
        self.assertTrue(c.timeline.filter(note='Replaced faulty access point.').exists())

    def test_ml_endpoints_and_authorization(self):
        # Public summary & predict accessible
        pub = self.client.get('/api/ml/public-summary/')
        self.assertEqual(pub.status_code, status.HTTP_200_OK)
        self.assertIn('department_accuracy', pub.data)

        pred = self.client.post(
            '/api/ml/predict/',
            {
                'title': 'Sparking electrical switchboard in Hostel Room 214',
                'description': 'Wall switch sparks and smells of burning plastic urgently.',
            },
            format='json',
        )
        self.assertEqual(pred.status_code, status.HTTP_200_OK)
        self.assertIn('predicted_category_name', pred.data)
        self.assertEqual(pred.data['similar_complaints'], [])

        # Student forbidden from ML insights & retrain
        self._auth(self.student)
        self.assertEqual(self.client.get('/api/ml/insights/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.post('/api/ml/retrain/').status_code, status.HTTP_403_FORBIDDEN)

        # Dept admin can view insights but cannot retrain
        self._auth(self.dept_admin)
        self.assertEqual(self.client.get('/api/ml/insights/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.post('/api/ml/retrain/').status_code, status.HTTP_403_FORBIDDEN)

    @override_settings(
        GOOGLE_CLIENT_ID='test-google-client-id.apps.googleusercontent.com',
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    )
    @patch('users.views.verify_google_id_token')
    def test_google_gmail_login_persists_user_and_enforces_portal_authz(self, mock_verify):
        def _latest_otp():
            self.assertTrue(mail.outbox, 'Expected an OTP email in outbox')
            match = re.search(r'\b(\d{6})\b', mail.outbox[-1].body)
            self.assertIsNotNone(match)
            return match.group(1)

        mock_verify.return_value = {
            'google_id': 'google-sub-12345',
            'email': 'newstudent@gmail.com',
            'full_name': 'Rahul Gmail',
            'avatar_url': 'https://lh3.googleusercontent.com/a/avatar1',
            'email_verified': True,
        }

        # 1. Config endpoint reports enabled
        cfg = self.client.get('/api/auth/google/config/')
        self.assertEqual(cfg.status_code, status.HTTP_200_OK)
        self.assertTrue(cfg.data['enabled'])

        # 2. Unregistered Gmail is blocked on BOTH admin and student portals (no auto-creation without signup)
        admin_attempt = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-jwt-token', 'portal': 'admin'},
            format='json',
        )
        self.assertEqual(admin_attempt.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(admin_attempt.data.get('requires_signup'))

        student_unreg = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-jwt-token', 'portal': 'student'},
            format='json',
        )
        self.assertEqual(student_unreg.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(student_unreg.data.get('requires_signup'))
        self.assertFalse(User.objects.filter(email='newstudent@gmail.com').exists())

        # 3. Student must sign up first with a valid password + email OTP
        mail.outbox.clear()
        reg = self.client.post(
            '/api/auth/register/student/',
            {
                'email': 'newstudent@gmail.com',
                'full_name': 'Rahul Gmail',
                'password': 'StrongPassword!234',
                'password_confirm': 'StrongPassword!234',
            },
            format='json',
        )
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        signup_verify = self.client.post(
            '/api/auth/verify-otp/',
            {'email': 'newstudent@gmail.com', 'purpose': 'signup', 'otp': _latest_otp(), 'portal': 'student'},
            format='json',
        )
        self.assertEqual(signup_verify.status_code, status.HTTP_200_OK)

        # 4. First Google login for existing password account requires password, then sends OTP
        no_pw = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-jwt-token', 'portal': 'student'},
            format='json',
        )
        self.assertEqual(no_pw.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(no_pw.data.get('requires_password'))

        mail.outbox.clear()
        res = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-jwt-token', 'portal': 'student', 'password': 'StrongPassword!234'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data.get('requires_otp'))
        self.assertEqual(res.data.get('purpose'), EmailOTP.Purpose.LOGIN_2FA)
        g_verify = self.client.post(
            '/api/auth/verify-otp/',
            {'email': 'newstudent@gmail.com', 'purpose': 'login_2fa', 'otp': _latest_otp(), 'portal': 'student'},
            format='json',
        )
        self.assertEqual(g_verify.status_code, status.HTTP_200_OK)
        self.assertIn('access', g_verify.data)

        saved_user = User.objects.get(email='newstudent@gmail.com')
        self.assertEqual(saved_user.google_id, 'google-sub-12345')
        self.assertEqual(saved_user.avatar_url, 'https://lh3.googleusercontent.com/a/avatar1')
        self.assertTrue(saved_user.is_email_verified)

        # 5. Repeat Google login updates avatar and still requires OTP on every login
        mock_verify.return_value['avatar_url'] = 'https://lh3.googleusercontent.com/a/avatar2'
        mail.outbox.clear()
        res2 = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-jwt-token', 'portal': 'student'},
            format='json',
        )
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertTrue(res2.data.get('requires_otp'))
        saved_user.refresh_from_db()
        self.assertEqual(saved_user.avatar_url, 'https://lh3.googleusercontent.com/a/avatar2')

        # 6. Pre-existing password-protected dept_admin cannot link Google without password
        mock_verify.return_value = {
            'google_id': 'google-admin-999',
            'email': self.dept_admin.email,
            'full_name': 'IT Admin',
            'avatar_url': 'https://lh3.googleusercontent.com/a/admin',
            'email_verified': True,
        }
        admin_no_pw = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-admin-jwt', 'portal': 'admin'},
            format='json',
        )
        self.assertEqual(admin_no_pw.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(admin_no_pw.data.get('requires_password'))
        self.dept_admin.refresh_from_db()
        self.assertIsNone(self.dept_admin.google_id)

        admin_bad_pw = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-admin-jwt', 'portal': 'admin', 'password': 'WrongPassword!'},
            format='json',
        )
        self.assertEqual(admin_bad_pw.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(admin_bad_pw.data.get('requires_password'))

        self.dept_admin.is_email_verified = True
        self.dept_admin.save(update_fields=['is_email_verified'])
        mail.outbox.clear()
        admin_ok = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-admin-jwt', 'portal': 'admin', 'password': 'StrongPassword!234'},
            format='json',
        )
        self.assertEqual(admin_ok.status_code, status.HTTP_200_OK)
        self.assertTrue(admin_ok.data.get('requires_otp'))
        self.dept_admin.refresh_from_db()
        self.assertEqual(self.dept_admin.google_id, 'google-admin-999')

        # 7. Strict portal separation & Passwordless Email OTP option
        admin_on_student_google = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-admin-jwt', 'portal': 'student'},
            format='json',
        )
        self.assertEqual(admin_on_student_google.status_code, status.HTTP_403_FORBIDDEN)

        mock_verify.return_value = {
            'google_id': 'google-sub-12345',
            'email': 'newstudent@gmail.com',
            'full_name': 'Rahul Gmail',
            'avatar_url': '',
            'email_verified': True,
        }
        student_on_admin_google = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-jwt-token', 'portal': 'admin'},
            format='json',
        )
        self.assertEqual(student_on_admin_google.status_code, status.HTTP_403_FORBIDDEN)

        self.student.is_email_verified = True
        self.student.save(update_fields=['is_email_verified'])
        admin_on_student_pw = self.client.post(
            '/api/auth/login/',
            {'email': self.dept_admin.email, 'password': 'StrongPassword!234', 'portal': 'student'},
            format='json',
        )
        self.assertEqual(admin_on_student_pw.status_code, status.HTTP_403_FORBIDDEN)

        student_on_admin_pw = self.client.post(
            '/api/auth/login/',
            {'email': self.student.email, 'password': 'StrongPassword!234', 'portal': 'admin'},
            format='json',
        )
        self.assertEqual(student_on_admin_pw.status_code, status.HTTP_403_FORBIDDEN)

        # Password login requires OTP on every login
        mail.outbox.clear()
        student_ok_pw = self.client.post(
            '/api/auth/login/',
            {'email': self.student.email, 'password': 'StrongPassword!234', 'portal': 'student'},
            format='json',
        )
        self.assertEqual(student_ok_pw.status_code, status.HTTP_200_OK)
        self.assertTrue(student_ok_pw.data.get('requires_otp'))

        # Passwordless Email OTP login option blocks unknown accounts and wrong portal
        unreg_otp = self.client.post(
            '/api/auth/login-otp/request/',
            {'email': 'nobody@krmu.edu', 'portal': 'student'},
            format='json',
        )
        self.assertEqual(unreg_otp.status_code, status.HTTP_404_NOT_FOUND)

        wrong_portal_otp = self.client.post(
            '/api/auth/login-otp/request/',
            {'email': self.dept_admin.email, 'portal': 'student'},
            format='json',
        )
        self.assertEqual(wrong_portal_otp.status_code, status.HTTP_403_FORBIDDEN)

        self.super_admin.is_email_verified = True
        self.super_admin.save(update_fields=['is_email_verified'])
        mail.outbox.clear()
        admin_otp_req = self.client.post(
            '/api/auth/login-otp/request/',
            {'email': self.super_admin.email, 'portal': 'admin'},
            format='json',
        )
        self.assertEqual(admin_otp_req.status_code, status.HTTP_200_OK)
        self.assertTrue(admin_otp_req.data.get('requires_otp'))
        admin_otp_done = self.client.post(
            '/api/auth/verify-otp/',
            {'email': self.super_admin.email, 'purpose': 'login_2fa', 'otp': _latest_otp(), 'portal': 'admin'},
            format='json',
        )
        self.assertEqual(admin_otp_done.status_code, status.HTTP_200_OK)
        self.assertIn('access', admin_otp_done.data)

    def test_account_deletion_self_and_super_admin(self):
        # Student with complaint cannot delete with wrong password
        Complaint.objects.create(
            student=self.student,
            category=self.cat_wifi,
            assigned_department=self.dept_it,
            title='WiFi slow',
            description='WiFi drops every 10 minutes in lab.',
            priority='medium',
        )
        self._auth(self.student)
        bad = self.client.post('/api/auth/me/delete/', {'password': 'WrongPassword'}, format='json')
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        # Student deletes own account with valid password (cascades complaints)
        ok = self.client.post('/api/auth/me/delete/', {'password': 'StrongPassword!234'}, format='json')
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        self.assertFalse(User.objects.filter(pk=self.student.pk).exists())

        # Last active super_admin cannot delete self
        self._auth(self.super_admin)
        last_super = self.client.post('/api/auth/me/delete/', {'password': 'StrongPassword!234'}, format='json')
        self.assertEqual(last_super.status_code, status.HTTP_400_BAD_REQUEST)

        # Super admin can permanently delete dept_admin via ?hard=true
        del_dept = self.client.delete(f'/api/auth/users/{self.dept_admin.pk}/?hard=true')
        self.assertEqual(del_dept.status_code, status.HTTP_200_OK)
        self.assertFalse(User.objects.filter(pk=self.dept_admin.pk).exists())

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    @patch('users.views.verify_google_id_token')
    def test_email_otp_signup_login_2fa_and_password_reset(self, mock_verify):
        def _latest_otp():
            self.assertTrue(mail.outbox, 'Expected an OTP email in outbox')
            match = re.search(r'\b(\d{6})\b', mail.outbox[-1].body)
            self.assertIsNotNone(match, f'Expected 6-digit OTP in email body: {mail.outbox[-1].body}')
            return match.group(1)

        # 1. Student signup dispatches 6-digit signup OTP and marks user unverified
        mail.outbox.clear()
        reg = self.client.post(
            '/api/auth/register/student/',
            {
                'email': 'otpuser@krmu.edu',
                'full_name': 'OTP Student',
                'password': 'StrongPassword!234',
                'password_confirm': 'StrongPassword!234',
            },
            format='json',
        )
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        self.assertTrue(reg.data.get('requires_otp'))
        self.assertEqual(reg.data.get('purpose'), EmailOTP.Purpose.SIGNUP)
        signup_otp = _latest_otp()

        # 2. Password login before email verification is blocked with 403 requires_otp (re-issues fresh OTP)
        login_blocked = self.client.post(
            '/api/auth/login/',
            {'email': 'otpuser@krmu.edu', 'password': 'StrongPassword!234'},
            format='json',
        )
        self.assertEqual(login_blocked.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(login_blocked.data.get('requires_otp'))
        signup_otp = _latest_otp()

        # 3. Wrong OTP fails and increments attempt counter, then valid OTP verifies & issues JWT
        wrong_otp = '999999' if signup_otp != '999999' else '000000'
        bad_otp = self.client.post(
            '/api/auth/verify-otp/',
            {'email': 'otpuser@krmu.edu', 'purpose': 'signup', 'otp': wrong_otp},
            format='json',
        )
        self.assertEqual(bad_otp.status_code, status.HTTP_400_BAD_REQUEST)
        otp_record = EmailOTP.objects.filter(email='otpuser@krmu.edu', purpose='signup').first()
        self.assertEqual(otp_record.attempts, 1)

        verify_res = self.client.post(
            '/api/auth/verify-otp/',
            {'email': 'otpuser@krmu.edu', 'purpose': 'signup', 'otp': signup_otp},
            format='json',
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertIn('access', verify_res.data)
        otp_user = User.objects.get(email='otpuser@krmu.edu')
        self.assertTrue(otp_user.is_email_verified)

        # 4. Enable Two-Factor Email OTP and confirm password + Google logins require login_2fa OTP
        self._auth(otp_user)
        toggle_res = self.client.post(
            '/api/auth/2fa/toggle/',
            {'enabled': True, 'password': 'StrongPassword!234'},
            format='json',
        )
        self.assertEqual(toggle_res.status_code, status.HTTP_200_OK)
        otp_user.refresh_from_db()
        self.assertTrue(otp_user.two_factor_enabled)

        self.client.force_authenticate(user=None)
        mail.outbox.clear()
        login_2fa = self.client.post(
            '/api/auth/login/',
            {'email': 'otpuser@krmu.edu', 'password': 'StrongPassword!234'},
            format='json',
        )
        self.assertEqual(login_2fa.status_code, status.HTTP_200_OK)
        self.assertTrue(login_2fa.data.get('requires_otp'))
        self.assertEqual(login_2fa.data.get('purpose'), EmailOTP.Purpose.LOGIN_2FA)
        code_2fa = _latest_otp()

        done_2fa = self.client.post(
            '/api/auth/verify-otp/',
            {'email': 'otpuser@krmu.edu', 'purpose': 'login_2fa', 'otp': code_2fa},
            format='json',
        )
        self.assertEqual(done_2fa.status_code, status.HTTP_200_OK)
        self.assertIn('access', done_2fa.data)

        # Google link with valid password still enforces 2FA OTP when two_factor_enabled=True
        mock_verify.return_value = {
            'google_id': 'google-otp-user-1',
            'email': 'otpuser@krmu.edu',
            'full_name': 'OTP Student',
            'avatar_url': '',
            'email_verified': True,
        }
        mail.outbox.clear()
        g_2fa = self.client.post(
            '/api/auth/google/',
            {'credential': 'fake-otp-jwt', 'portal': 'student', 'password': 'StrongPassword!234'},
            format='json',
        )
        self.assertEqual(g_2fa.status_code, status.HTTP_200_OK)
        self.assertTrue(g_2fa.data.get('requires_otp'))
        self.assertEqual(g_2fa.data.get('purpose'), EmailOTP.Purpose.LOGIN_2FA)

        # 5. Forgot password -> reset password via 6-digit OTP
        mail.outbox.clear()
        fp_res = self.client.post(
            '/api/auth/forgot-password/',
            {'email': 'otpuser@krmu.edu'},
            format='json',
        )
        self.assertEqual(fp_res.status_code, status.HTTP_200_OK)
        reset_otp = _latest_otp()

        rp_res = self.client.post(
            '/api/auth/reset-password/',
            {'email': 'otpuser@krmu.edu', 'otp': reset_otp, 'new_password': 'BrandNewPassword!99'},
            format='json',
        )
        self.assertEqual(rp_res.status_code, status.HTTP_200_OK)
        otp_user.refresh_from_db()
        self.assertTrue(otp_user.check_password('BrandNewPassword!99'))
