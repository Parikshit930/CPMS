from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient

from todos.models import CampusXPBonus
from .models import CampusRoom, DoubtPost, DoubtReply, FacultyCabin, LostFoundItem, StudentCourseAttendance, StudyResource

User = get_user_model()


class CampusFeaturesTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.student = User.objects.create_user(
            email='stu1@krmu.edu.in',
            password='Password123!',
            full_name='Student One',
            role=User.Role.STUDENT,
            student_id='230101001',
        )
        self.other_student = User.objects.create_user(
            email='stu2@krmu.edu.in',
            password='Password123!',
            full_name='Student Two',
            role=User.Role.STUDENT,
            student_id='230101002',
        )
        self.faculty = User.objects.create_user(
            email='faculty@krmu.edu.in',
            password='Password123!',
            full_name='Prof. Sharma',
            role=User.Role.DEPT_ADMIN,
        )

    def test_student_cannot_upload_csvs_or_edit_attendance(self):
        self.client.force_authenticate(user=self.student)
        csv_file = SimpleUploadedFile('test.csv', b'course_code,course_name,total_classes,attended_classes\nCSE-301,DAA,20,18\n')
        res1 = self.client.post('/api/campus/attendance/import-csv/', {'file': csv_file}, format='multipart')
        self.assertEqual(res1.status_code, 403)

        res2 = self.client.post('/api/campus/attendance/', {
            'course_code': 'CSE-301', 'course_name': 'DAA', 'total_classes': 10, 'attended_classes': 10
        })
        self.assertEqual(res2.status_code, 403)

        res3 = self.client.post('/api/campus/rooms/import-csv/', {'csv_text': 'room_number,block\nA-101,A-Block'})
        self.assertEqual(res3.status_code, 403)

        res4 = self.client.post('/api/campus/cabins/import-csv/', {'csv_text': 'name,cabin_number\nDr. A,A-210'})
        self.assertEqual(res4.status_code, 403)

    def test_faculty_csv_imports_and_student_reads_safe_margin(self):
        self.client.force_authenticate(user=self.faculty)
        att_csv = (
            'course_code,course_name,total_classes,attended_classes,target_percent,faculty_name\n'
            'CSE-301,Algorithms,20,18,75,Dr. Sharma\n'
            'CSE-302,OS,20,12,75,Prof. Verma\n'
        )
        res = self.client.post('/api/campus/attendance/import-csv/', {'csv_text': att_csv})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['imported'], 2)

        rooms_csv = 'room_number,block,room_type,capacity,day,start_time,end_time,course_code\nA-101,A-Block,classroom,60,Monday,09:00,10:00,CSE-301\n'
        r_res = self.client.post('/api/campus/rooms/import-csv/', {'csv_text': rooms_csv})
        self.assertEqual(r_res.status_code, 200)
        self.assertEqual(CampusRoom.objects.count(), 1)

        cabins_csv = 'name,department,cabin_number,block,status\nDr. Sharma,CSE,A-210,A-Block,available\n'
        c_res = self.client.post('/api/campus/cabins/import-csv/', {'csv_text': cabins_csv})
        self.assertEqual(c_res.status_code, 200)
        self.assertEqual(FacultyCabin.objects.count(), 1)

        # Student reads attendance predictor
        self.client.force_authenticate(user=self.student)
        stu_att = self.client.get('/api/campus/attendance/')
        self.assertEqual(stu_att.status_code, 200)
        by_code = {item['course_code']: item for item in stu_att.data['results']}
        self.assertEqual(by_code['CSE-301']['safe_bunk'], 4)
        self.assertGreater(by_code['CSE-302']['needed_to_attend'], 0)

        # Student checks live room finder at Monday 09:30 (occupied) vs 11:00 (free)
        occ = self.client.get('/api/campus/rooms/live/?day=Monday&time=09:30')
        self.assertEqual(occ.data['free_count'], 0)
        free = self.client.get('/api/campus/rooms/live/?day=Monday&time=11:00')
        self.assertEqual(free.data['free_count'], 1)

    def test_flashcards_doubts_xp_and_lost_found_handover_permissions(self):
        self.client.force_authenticate(user=self.student)
        res = StudyResource.objects.create(
            title='OS Notes', subject='Operating Systems', content_text='Deadlock: Circular wait condition.', uploaded_by=self.faculty, is_verified=True
        )
        fc = self.client.get(f'/api/campus/resources/{res.id}/flashcards/')
        self.assertEqual(fc.status_code, 200)
        self.assertEqual(len(fc.data['cards']), 5)

        xp = self.client.post('/api/campus/flashcards/complete/', {'resource_id': res.id})
        self.assertEqual(xp.status_code, 200)
        self.assertEqual(xp.data['awarded_xp'], 25)

        # Doubt helpful XP
        doubt = DoubtPost.objects.create(author=self.student, subject='OS', title='What is thrashing?', description='Explain thrashing.')
        reply = DoubtReply.objects.create(doubt=doubt, author=self.other_student, body='Excessive paging activity.')
        h_res = self.client.post(f'/api/campus/doubts/{doubt.id}/helpful/{reply.id}/')
        self.assertEqual(h_res.status_code, 200)
        self.assertTrue(CampusXPBonus.objects.filter(student=self.other_student, source='doubt_helpful', points=15).exists())

        # Lost & Found auto-tag & handover permission
        lf = self.client.post('/api/campus/lost-found/', {'item_type': 'found', 'title': 'Black Boat Earbuds near Library'})
        self.assertEqual(lf.status_code, 201)
        self.assertIn('Earbuds / Audio', lf.data['tags_list'])
        self.assertEqual(lf.data['block'], 'Central Library')

        item_id = lf.data['id']
        self.client.force_authenticate(user=self.other_student)
        forbidden = self.client.post(f'/api/campus/lost-found/{item_id}/handover/', {'handed_over_to': 'Someone'})
        self.assertEqual(forbidden.status_code, 403)

        self.client.force_authenticate(user=self.student)
        ok = self.client.post(f'/api/campus/lost-found/{item_id}/handover/', {'handed_over_to': 'Owner'})
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data['status'], LostFoundItem.ItemStatus.HANDED_OVER)

    def test_zero_proxy_qr_session_device_lock_and_auto_sync(self):
        import json
        self.client.force_authenticate(user=self.faculty)
        start = self.client.post('/api/campus/attendance-session/start/', {
            'course_code': 'CSE-401',
            'course_name': 'Distributed Systems',
            'room_number': 'A-101',
            'sonic_enabled': True,
        })
        self.assertEqual(start.status_code, 201)
        sid = start.data['id']
        qr = json.loads(start.data['qr_payload'])
        emoji = start.data['challenge_emoji']

        # Student 1 fails without SonicLock when sonic_enabled=True
        self.client.force_authenticate(user=self.student)
        no_sonic = self.client.post('/api/campus/attendance-session/checkin/', {
            'session_id': sid, 'token': qr['tok'], 'challenge_emoji': emoji,
            'device_hash': 'dev-abc', 'sonic_verified': False, 'biometric_verified': True,
        })
        self.assertEqual(no_sonic.status_code, 403)

        # Student 1 succeeds with all checks
        ok = self.client.post('/api/campus/attendance-session/checkin/', {
            'session_id': sid, 'token': qr['tok'], 'challenge_emoji': emoji,
            'device_hash': 'dev-abc', 'sonic_verified': True, 'biometric_verified': True,
        })
        self.assertEqual(ok.status_code, 201)
        self.assertEqual(ok.data['course']['attended_classes'], 1)
        self.assertEqual(ok.data['course']['total_classes'], 1)

        # Student 2 using same device_hash is blocked as proxy!
        self.client.force_authenticate(user=self.other_student)
        proxy = self.client.post('/api/campus/attendance-session/checkin/', {
            'session_id': sid, 'token': qr['tok'], 'challenge_emoji': emoji,
            'device_hash': 'dev-abc', 'sonic_verified': True, 'biometric_verified': True,
        })
        self.assertEqual(proxy.status_code, 403)

        # Faculty closes session -> absent enrolled student gets total_classes incremented if enrolled
        StudentCourseAttendance.objects.create(
            student=self.other_student, course_code='CSE-401', course_name='Distributed Systems', total_classes=1, attended_classes=1
        )
        self.client.force_authenticate(user=self.faculty)
        closed = self.client.post(f'/api/campus/attendance-session/{sid}/close/')
        self.assertEqual(closed.status_code, 200)
        self.assertFalse(closed.data['is_active'])
        other_rec = StudentCourseAttendance.objects.get(student=self.other_student, course_code='CSE-401')
        self.assertEqual(other_rec.total_classes, 2)
        self.assertEqual(other_rec.attended_classes, 1)
