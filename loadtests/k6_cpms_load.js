import http from 'k6/http';
import { check, group, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:8000';
const TEST_EMAIL = __ENV.TEST_EMAIL || 'student@krmu.edu.in';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || 'Student@123';

// Safety guard: never run load tests against production hosts
if (BASE_URL.includes('onrender.com') || BASE_URL.includes('vercel.app')) {
  throw new Error(`Refusing to run load test against non-local/staging URL: ${BASE_URL}`);
}

export const options = {
  stages: [
    { duration: __ENV.STAGE1_RAMP || '15s', target: 20 },
    { duration: __ENV.STAGE1_HOLD || '20s', target: 20 },
    { duration: __ENV.STAGE2_RAMP || '15s', target: 50 },
    { duration: __ENV.STAGE2_HOLD || '20s', target: 50 },
    { duration: __ENV.STAGE3_RAMP || '15s', target: 100 },
    { duration: __ENV.STAGE3_HOLD || '20s', target: 100 },
    { duration: __ENV.STAGE_DOWN || '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export function setup() {
  let loginRes = http.post(
    `${BASE_URL}/api/auth/login/`,
    JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD, portal: 'student' }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  if (loginRes.status !== 200) {
    const uniqueEmail = `k6_load_${Date.now()}@krmu.edu.in`;
    loginRes = http.post(
      `${BASE_URL}/api/auth/register/student/`,
      JSON.stringify({
        email: uniqueEmail,
        full_name: 'K6 Load Test Student',
        password: TEST_PASSWORD,
        password_confirm: TEST_PASSWORD,
        student_id: 'K6-LOAD-001',
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  check(loginRes, { 'setup auth status 200/201': (r) => r.status === 200 || r.status === 201 });
  const body = loginRes.json();
  const token = body.access;

  const catRes = http.get(`${BASE_URL}/api/categories/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  let categoryId = 1;
  if (catRes.status === 200) {
    const cats = catRes.json();
    const list = Array.isArray(cats) ? cats : cats.results || [];
    if (list.length > 0) categoryId = list[0].id;
  }

  return { token, categoryId };
}

export default function (data) {
  const authHeaders = {
    Authorization: `Bearer ${data.token}`,
    'Content-Type': 'application/json',
  };

  // 1. Public landing / health & cached public data
  group('1_public_landing', () => {
    const h = http.get(`${BASE_URL}/api/health/`);
    check(h, { 'health 200': (r) => r.status === 200 });

    const ml = http.get(`${BASE_URL}/api/ml/public-summary/`);
    check(ml, { 'ml public summary 200': (r) => r.status === 200 });

    const depts = http.get(`${BASE_URL}/api/auth/departments/`);
    check(depts, { 'departments 200': (r) => r.status === 200 });
  });

  sleep(0.5);

  // 2. Authenticated dashboard & complaint list
  group('2_dashboard_and_complaints', () => {
    const stats = http.get(`${BASE_URL}/api/dashboard/stats/`, { headers: authHeaders });
    check(stats, { 'dashboard stats 200': (r) => r.status === 200 });

    const list = http.get(`${BASE_URL}/api/complaints/`, { headers: authHeaders });
    check(list, { 'complaints list 200': (r) => r.status === 200 });

    const cats = http.get(`${BASE_URL}/api/categories/`, { headers: authHeaders });
    check(cats, { 'categories 200': (r) => r.status === 200 });
  });

  sleep(0.5);

  // 3. Movement list & faculty options (cached)
  group('3_movements_read', () => {
    const movs = http.get(`${BASE_URL}/api/movements/`, { headers: authHeaders });
    check(movs, { 'movements list 200': (r) => r.status === 200 });

    const fac = http.get(`${BASE_URL}/api/movements/faculty-options/`, { headers: authHeaders });
    check(fac, { 'faculty options 200': (r) => r.status === 200 });
  });

  sleep(0.5);

  // 4. Write path: 10% of iterations create a complaint (mocked/local DB only)
  if (__ITER % 10 === 0 && __VU <= 10) {
    group('4_create_complaint', () => {
      const payload = JSON.stringify({
        title: `Load test issue VU${__VU}-${__ITER}`,
        description: 'Automated k6 local load test complaint entry for throughput check.',
        category: data.categoryId,
        priority: 'medium',
        is_anonymous: false,
      });
      const res = http.post(`${BASE_URL}/api/complaints/create/`, payload, { headers: authHeaders });
      check(res, { 'complaint create 201': (r) => r.status === 201 });
    });
  }

  sleep(1);
}
