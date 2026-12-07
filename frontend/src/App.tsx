import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EntranceIntro } from './components/EntranceIntro';
import { AppInstallPrompt } from './components/AppInstallPrompt';
import { AppUpdatePrompt } from './components/AppUpdatePrompt';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import About from './pages/About';
import Help from './pages/Help';
import Contact from './pages/Contact';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import StudentLogin from './pages/StudentLogin';
import AdminLogin from './pages/AdminLogin';
import Signup from './pages/Signup';
import AdminSignup from './pages/AdminSignup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import StudentDashboard from './pages/student/Dashboard';
import RaiseComplaint from './pages/student/RaiseComplaint';
import MyComplaints from './pages/student/MyComplaints';
import ComplaintDetail from './pages/student/ComplaintDetail';
import Notifications from './pages/student/Notifications';
import StudentProfile from './pages/student/Profile';
import StudentMovement from './pages/student/StudentMovement';
import TodoLeaderboard from './pages/student/TodoLeaderboard';
import AttendanceTimetable from './pages/student/AttendanceTimetable';
import RoomFinder from './pages/student/RoomFinder';
import StudyHub from './pages/student/StudyHub';
import DoubtsCabins from './pages/student/DoubtsCabins';
import LostFound from './pages/student/LostFound';
import AdminDashboard from './pages/admin/Dashboard';
import MovementManagement from './pages/admin/MovementManagement';
import AdminComplaints from './pages/admin/Complaints';
import AdminComplaintDetail from './pages/admin/ComplaintDetail';
import AdminAnalytics from './pages/admin/Analytics';
import AdminDepartments from './pages/admin/Departments';
import AdminCategories from './pages/admin/Categories';
import AdminUsers from './pages/admin/Users';
import AdminReports from './pages/admin/Reports';
import AdminSettings from './pages/admin/Settings';
import AdminProfile from './pages/admin/Profile';
import MLStudio from './pages/admin/MLStudio';

function PrivateRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles: string[];
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
      </div>
    );
  }
  if (!user) {
    if (allowedRoles.includes('student')) return <Navigate to="/login/student" replace />;
    return <Navigate to="/login/admin" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    if (user.role === 'student') return <Navigate to="/student" replace />;
    return <Navigate to="/admin" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/about" element={<About />} />
      <Route path="/help" element={<Help />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/login" element={<Navigate to="/login/student" replace />} />
      <Route path="/login/student" element={<StudentLogin />} />
      <Route path="/login/admin" element={<AdminLogin />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/signup/admin" element={<AdminSignup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
        path="/student"
        element={
          <PrivateRoute allowedRoles={['student']}>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<StudentDashboard />} />
        <Route path="attendance" element={<AttendanceTimetable />} />
        <Route path="rooms" element={<RoomFinder />} />
        <Route path="study-hub" element={<StudyHub />} />
        <Route path="doubts" element={<DoubtsCabins />} />
        <Route path="lost-found" element={<LostFound />} />
        <Route path="movement" element={<StudentMovement />} />
        <Route path="todos" element={<TodoLeaderboard />} />
        <Route path="complaints" element={<MyComplaints />} />
        <Route path="complaints/:id" element={<ComplaintDetail />} />
        <Route path="raise" element={<RaiseComplaint />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="profile" element={<StudentProfile />} />
      </Route>
      <Route
        path="/admin"
        element={
          <PrivateRoute allowedRoles={['dept_admin', 'super_admin']}>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="attendance" element={<AttendanceTimetable />} />
        <Route path="rooms" element={<RoomFinder />} />
        <Route path="study-hub" element={<StudyHub />} />
        <Route path="doubts" element={<DoubtsCabins />} />
        <Route path="lost-found" element={<LostFound />} />
        <Route path="movements" element={<MovementManagement />} />
        <Route path="complaints" element={<AdminComplaints />} />
        <Route path="complaints/:id" element={<AdminComplaintDetail />} />
        <Route path="ml-studio" element={<MLStudio />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route
          path="departments"
          element={
            <PrivateRoute allowedRoles={['super_admin']}>
              <AdminDepartments />
            </PrivateRoute>
          }
        />
        <Route
          path="categories"
          element={
            <PrivateRoute allowedRoles={['super_admin']}>
              <AdminCategories />
            </PrivateRoute>
          }
        />
        <Route
          path="users"
          element={
            <PrivateRoute allowedRoles={['super_admin']}>
              <AdminUsers />
            </PrivateRoute>
          }
        />
        <Route path="reports" element={<AdminReports />} />
        <Route
          path="settings"
          element={
            <PrivateRoute allowedRoles={['super_admin']}>
              <AdminSettings />
            </PrivateRoute>
          }
        />
        <Route path="profile" element={<AdminProfile />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function NativeBackHandler() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const backListener = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) {
        navigate(-1);
      } else {
        CapApp.exitApp();
      }
    });

    const urlListener = CapApp.addListener('appUrlOpen', async ({ url }) => {
      if (!url || !url.startsWith('com.krmu.cpms://auth')) return;
      try {
        const query = url.split('?')[1] || '';
        const params = new URLSearchParams(query);
        const access = params.get('access');
        const refresh = params.get('refresh');
        const role = params.get('role') || 'student';
        if (access && refresh) {
          localStorage.setItem('access', access);
          localStorage.setItem('refresh', refresh);
          await Browser.close().catch(() => {});
          await refreshUser();
          navigate(role === 'student' ? '/student' : '/admin', { replace: true });
        }
      } catch {
        // ignore malformed callback URLs
      }
    });

    return () => {
      backListener.then((handle) => handle.remove()).catch(() => {});
      urlListener.then((handle) => handle.remove()).catch(() => {});
    };
  }, [navigate, refreshUser]);

  return null;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ErrorBoundary>
          <AuthProvider>
            <ToastProvider>
              <NativeBackHandler />
              <EntranceIntro />
              <AppUpdatePrompt />
              <AppRoutes />
              <AppInstallPrompt />
            </ToastProvider>
          </AuthProvider>
        </ErrorBoundary>
      </BrowserRouter>
    </MotionConfig>
  );
}
