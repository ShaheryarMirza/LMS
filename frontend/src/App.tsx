import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/common/Toast';
import { AuthPage } from './pages/AuthPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { StudentCourseDetails } from './pages/StudentCourseDetails';
import { StudentLessonViewer } from './pages/StudentLessonViewer';
import { ProfilePage } from './pages/ProfilePage';
import { InstructorDashboard } from './pages/InstructorDashboard';
import { InstructorCourses } from './pages/InstructorCourses';
import { InstructorCourseBuilder } from './pages/InstructorCourseBuilder';
import { InstructorStudentPerformance } from './pages/InstructorStudentPerformance';
import { InstructorMediaLibrary } from './pages/InstructorMediaLibrary';
import { InstructorDiscussions } from './pages/InstructorDiscussions';
import { AdminDashboard } from './pages/AdminDashboard';
import { PublicVerifyCertificate } from './pages/PublicVerifyCertificate';
import { InstructorLiveStudio } from './pages/InstructorLiveStudio';
import { StudentLiveClassroom } from './pages/StudentLiveClassroom';

const MainContent: React.FC = () => {
  const { user, loading } = useAuth();
  const path = window.location.pathname;

  if (path.startsWith('/verify/')) {
    const credentialId = path.split('/')[2];
    return <PublicVerifyCertificate credentialId={credentialId} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <p className="text-slate-500 font-medium animate-pulse">Initializing Enterprise LMS Workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  // ---------------------------------------------------------------------------
  // CLIENT-SIDE ROUTE PROTECTION FOR ADMIN ROLE
  // Admins can access /admin/users and /admin/enrollments
  // ---------------------------------------------------------------------------
  if (user.role === 'ADMIN') {
    if (path.startsWith('/admin/zoom')) {
      window.history.replaceState({}, '', '/admin/users');
      return (
        <AdminDashboard accessWarning="Access denied. Zoom Cloud integration settings are strictly reserved for Super Admins." />
      );
    }

    if (path.startsWith('/admin/instructors')) {
      window.history.replaceState({}, '', '/admin/users');
      return <AdminDashboard />;
    }

    if (
      path.startsWith('/instructor') ||
      (path.startsWith('/student/courses/') && path.includes('/lessons/'))
    ) {
      window.history.replaceState({}, '', '/admin/users');
      return (
        <AdminDashboard accessWarning="Access denied. Admins cannot view or modify course curriculum, studio builders, or media playback." />
      );
    }

    return <AdminDashboard />;
  }

  // Admin routes for SUPER_ADMIN
  if (path.startsWith('/admin')) {
    if (path.startsWith('/admin/instructors')) {
      window.history.replaceState({}, '', '/admin/users');
    }
    return <AdminDashboard />;
  }

  // Instructor Student Performance & Analytics Roster
  if (path.startsWith('/instructor/performance') || path.startsWith('/instructor/roster')) {
    return <InstructorStudentPerformance />;
  }

  // Instructor Global Media & DRM Video Library
  if (path.startsWith('/instructor/media')) {
    return <InstructorMediaLibrary />;
  }

  // Instructor Q&A & Course Discussions
  if (path.startsWith('/instructor/discussions')) {
    return <InstructorDiscussions />;
  }

  // Instructor Live Interactive Broadcast Studio
  if (path.startsWith('/instructor/live/')) {
    const sessionId = path.split('/')[3];
    return <InstructorLiveStudio sessionId={sessionId} />;
  }

  // Instructor Studio & Curriculum Builder routes
  if (path.startsWith('/instructor/courses/')) {
    const courseId = path.split('/')[3];
    return <InstructorCourseBuilder courseId={courseId} />;
  }

  if (path.startsWith('/instructor/dashboard') || path.startsWith('/instructor/courses') || path.startsWith('/instructor')) {
    return <InstructorDashboard />;
  }

  // Profile & Account Security route (All authenticated roles)
  if (path.startsWith('/profile')) {
    return <ProfilePage />;
  }

  // Student Live Interactive Classroom (LiveKit WebRTC + Hardware DRM)
  if (path.startsWith('/student/live/')) {
    const sessionId = path.split('/')[3];
    return <StudentLiveClassroom sessionId={sessionId} />;
  }

  // Student Video & Lesson Learning Experience routes
  if (path.startsWith('/student/courses/') && path.includes('/lessons/')) {
    const parts = path.split('/');
    const courseId = parts[3];
    const lessonId = parts[5];
    return <StudentLessonViewer courseId={courseId} lessonId={lessonId} />;
  }

  // Student Course Details / Curriculum Landing route
  if (path.startsWith('/student/courses/')) {
    const courseId = path.split('/')[3];
    return <StudentCourseDetails courseId={courseId} />;
  }

  // Default landings based on role
  if (user.role === 'INSTRUCTOR' || user.role === 'SUPER_ADMIN') {
    return <InstructorDashboard />;
  }

  return <StudentDashboard />;
};

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
          <MainContent />
        </div>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
