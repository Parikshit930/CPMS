from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import DailyQuoteClaim, StudentTask
from .quotes import MOTIVATIONAL_QUOTES, pick_unique_daily_quote

User = get_user_model()


class TodoAndLeaderboardTests(TestCase):
    def setUp(self):
        self.s1 = User.objects.create_user(
            email='s1_todo@krmu.edu.in',
            password='Password@123',
            full_name='Aarav One',
            role='student',
            student_id='ROLL01',
        )
        self.s2 = User.objects.create_user(
            email='s2_todo@krmu.edu.in',
            password='Password@123',
            full_name='Bhavya Two',
            role='student',
            student_id='ROLL02',
        )
        self.client1 = APIClient()
        self.client1.force_authenticate(user=self.s1)
        self.client2 = APIClient()
        self.client2.force_authenticate(user=self.s2)

    def test_create_toggle_gift_box_on_last_task_of_day(self):
        r1 = self.client1.post('/api/todos/create/', {'title': 'Revise DBMS', 'priority': 'high'}, format='json')
        self.assertEqual(r1.status_code, 201)
        t1_id = r1.data['task']['id']

        r2 = self.client1.post('/api/todos/create/', {'title': 'Finish ML Lab', 'priority': 'medium'}, format='json')
        self.assertEqual(r2.status_code, 201)
        t2_id = r2.data['task']['id']

        # Completing first task when 1 remains should NOT unlock gift box
        tog1 = self.client1.patch(f'/api/todos/{t1_id}/toggle/')
        self.assertEqual(tog1.status_code, 200)
        self.assertIsNone(tog1.data['gift_box'])

        # Completing last task of the day unlocks gift box with motivational quote
        tog2 = self.client1.patch(f'/api/todos/{t2_id}/toggle/')
        self.assertEqual(tog2.status_code, 200)
        self.assertIsNotNone(tog2.data['gift_box'])
        self.assertTrue(tog2.data['gift_box']['unlocked'])
        self.assertTrue(tog2.data['gift_box']['newly_unlocked'])
        self.assertTrue(len(tog2.data['gift_box']['quote']) > 5)

    def test_cross_user_isolation(self):
        task = StudentTask.objects.create(student=self.s1, title='Private Task')
        res = self.client2.patch(f'/api/todos/{task.id}/toggle/')
        self.assertEqual(res.status_code, 404)
        del_res = self.client2.delete(f'/api/todos/{task.id}/delete/')
        self.assertEqual(del_res.status_code, 404)

    def test_daily_quotes_different_per_user_and_non_repeatable(self):
        today = timezone.localdate()
        q1_idx, _, _ = pick_unique_daily_quote(self.s1.id, today, set())
        q2_idx, _, _ = pick_unique_daily_quote(self.s2.id, today, set())
        self.assertNotEqual(q1_idx, q2_idx)

        # Simulate 30 consecutive days for s1: never repeats
        seen = set()
        for d in range(min(30, len(MOTIVATIONAL_QUOTES))):
            idx, _, _ = pick_unique_daily_quote(self.s1.id, today + timedelta(days=d), seen)
            self.assertNotIn(idx, seen)
            seen.add(idx)

    def test_leaderboard_ranks_by_completed_tasks(self):
        StudentTask.objects.create(student=self.s1, title='T1', is_completed=True, completed_at=timezone.now())
        StudentTask.objects.create(student=self.s2, title='T2a', is_completed=True, completed_at=timezone.now())
        StudentTask.objects.create(student=self.s2, title='T2b', is_completed=True, completed_at=timezone.now())

        res = self.client1.get('/api/todos/leaderboard/')
        self.assertEqual(res.status_code, 200)
        board = res.data['leaderboard']
        self.assertEqual(board[0]['id'], self.s2.id)
        self.assertEqual(board[0]['rank'], 1)
        self.assertEqual(board[0]['completed_count'], 2)
        self.assertEqual(board[1]['id'], self.s1.id)
        self.assertEqual(board[1]['rank'], 2)
        self.assertEqual(res.data['my_rank']['rank'], 2)
