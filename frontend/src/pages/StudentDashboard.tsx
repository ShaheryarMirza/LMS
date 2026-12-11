import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StudentLayout } from '../layouts/StudentLayout';
import { isNativeContainer } from '../utils/deviceFingerprint';
import {
  BookOpen,
  CheckCircle2,
  Award,
  TrendingUp,
  Clock,
  ShieldCheck,
  AlertTriangle,
  PlayCircle,
  ArrowRight,
  Sparkles,
  HelpCircle,
  Smartphone,
  GraduationCap,
  Layers,
  Calendar,
  Radio,
} from 'lucide-react';

interface EnrolledCourse {
  id: string;
  title: string;
  description?: string | null;
  accessType: string;
  status: string;
  isPublished: boolean;
  createdAt: string;
  instructor?: {
    id: string;
    fullName: string;
    email: string;
    bio?: string | null;
  } | null;
  enrolledAt: string;
  expiresAt: string | null;
  daysRemaining: number | null;
  enrollmentStatus: string;
  progress: {
    totalLessons: number;
    completedLessons: number;
    progressPercentage: number;
  };
}

interface StudentStats {
  activeCoursesCount: number;
  completedLecturesCount: number;
  quizzesPassedCount: number;
  overallProgress: number;
  boundDevicesCount: number;
  maxDevices: number;
}

interface ActiveLiveSession {
  id: string;
  courseId: string;
  title: string;
  status: string;
  scheduledAt?: string | null;
  startedAt?: string | null;
  course: {
    id: string;
    title: string;
    courseCode?: string | null;
  };
  instructor?: {
    id: string;
    fullName: string;
  } | null;
}

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const isNative = isNativeContainer();

  const [courses, setCourses] = useState<EnrolledCourse[]>([]);
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [activeSessions, setActiveSessions] = useState<ActiveLiveSession[]>([]);
  const [scheduledSessions, setScheduledSessions] = useState<ActiveLiveSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const fetchLiveSessions = async () => {
      try {
        const [liveRes, scheduledRes] = await Promise.allSettled([
          api.get('/live/sessions/active'),
          api.get('/live/sessions/scheduled'),
        ]);
        if (isMounted && liveRes.status === 'fulfilled' && liveRes.value.data?.data) {
          setActiveSessions(liveRes.value.data.data);
        }
        if (isMounted && scheduledRes.status === 'fulfilled' && scheduledRes.value.data?.data) {
          setScheduledSessions(scheduledRes.value.data.data);
        }
      } catch (e) {
        // Silent fail for polling
      }
    };

    const loadDashboardData = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [coursesRes, statsRes, liveRes, scheduledRes] = await Promise.allSettled([
          api.get('/student/courses'),
          api.get('/student/stats'),
          api.get('/live/sessions/active'),
          api.get('/live/sessions/scheduled'),
        ]);

        if (coursesRes.status === 'fulfilled' && isMounted) {
          setCourses(coursesRes.value.data?.data || []);
        }

        if (statsRes.status === 'fulfilled' && isMounted) {
          setStats(statsRes.value.data?.data || null);
        }

        if (liveRes.status === 'fulfilled' && isMounted) {
          setActiveSessions(liveRes.value.data?.data || []);
        }

        if (scheduledRes.status === 'fulfilled' && isMounted) {
          setScheduledSessions(scheduledRes.value.data?.data || []);
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMsg(err.response?.data?.message || 'Failed to load enrolled courses');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadDashboardData();

    // Poll for active & scheduled live sessions every 10 seconds
    const pollInterval = setInterval(fetchLiveSessions, 10000);

    // Also refresh immediately on browser navigation (popstate) or window focus
    const handleLocationOrFocus = () => {
      void fetchLiveSessions();
    };
    window.addEventListener('popstate', handleLocationOrFocus);
    window.addEventListener('focus', handleLocationOrFocus);

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
      window.removeEventListener('popstate', handleLocationOrFocus);
      window.removeEventListener('focus', handleLocationOrFocus);
    };
  }, []);

  // Compute KPI metrics with fallback to local sums
  const computedMetrics = useMemo(() => {
    const activeCourses = stats?.activeCoursesCount ?? courses.length;
    const completedLectures =
      stats?.completedLecturesCount ??
      courses.reduce((acc, c) => acc + (c.progress?.completedLessons || 0), 0);
    const totalLessons = courses.reduce((acc, c) => acc + (c.progress?.totalLessons || 0), 0);
    const overallProgress =
      stats?.overallProgress ??
      (totalLessons > 0 ? Math.round((completedLectures / totalLessons) * 100) : 0);
    const quizzesPassed = stats?.quizzesPassedCount ?? 0;
    const boundDevices = stats?.boundDevicesCount ?? 2;
    const maxDevices = stats?.maxDevices ?? 2;

    return {
      activeCourses,
      completedLectures,
      overallProgress,
      quizzesPassed,
      boundDevices,
      maxDevices,
    };
  }, [courses, stats]);

  // Color generator for course cards
  const getCardTheme = (index: number) => {
    const gradients = [
      'from-slate-900 via-indigo-950 to-slate-900 border-indigo-500/20',
      'from-slate-950 via-slate-900 to-indigo-950 border-violet-500/20',
      'from-indigo-950 via-slate-900 to-slate-900 border-blue-500/20',
      'from-slate-900 via-slate-950 to-slate-900 border-indigo-500/20',
    ];
    return gradients[index % gradients.length];
  };

  return (
    <StudentLayout activeView="COURSES">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Real-Time Live Classroom Active Banner */}
        {activeSessions.length > 0 && (
          <div className="space-y-4">
            {activeSessions.map((session) => (
              <div
                key={session.id}
                className="relative overflow-hidden rounded-3xl p-5 sm:p-6 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white shadow-2xl border border-red-400/40 animate-pulse transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white shrink-0 shadow-inner">
                    <Radio className="w-6 h-6 text-white" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-black/40 backdrop-blur-md text-[11px] font-black uppercase tracking-wider text-amber-300 border border-amber-300/30 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-red-400 animate-ping inline-block" />
                        <span>LIVE NOW</span>
                      </span>
                      <span className="text-xs font-bold text-white/90">
                        Course: {session.course.title}
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                      🔴 LIVE CLASS IN PROGRESS: {session.title}
                    </h2>
                    {session.instructor && (
                      <p className="text-xs text-white/85 font-medium">
                        Instructor: {session.instructor.fullName}
                      </p>
                    )}
                  </div>
                </div>

                <a
                  href={`/student/live/${session.id}`}
                  className="px-6 py-3 rounded-2xl bg-white hover:bg-slate-100 text-rose-700 font-black text-xs uppercase tracking-wider shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2 shrink-0 border border-white/40"
                >
                  <Radio className="w-4 h-4 text-rose-600" />
                  <span>Join Live Session</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            ))}
          </div>
        )}

        {/* UPCOMING SCHEDULED LIVE CLASSES NOTICE */}
        {scheduledSessions.length > 0 && (
          <div className="bg-white rounded-3xl border border-indigo-200 shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900">Upcoming Live Classes</h2>
                  <p className="text-[11px] text-slate-500">
                    Scheduled sessions for your enrolled courses
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                {scheduledSessions.length} Upcoming
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {scheduledSessions.map((session) => (
                <div
                  key={session.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block truncate">
                    {session.course.title}
                  </span>
                  <h3 className="text-xs font-extrabold text-slate-900 truncate">
                    {session.title}
                  </h3>
                  <p className="text-[11px] text-slate-600 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      {session.scheduledAt
                        ? new Date(session.scheduledAt).toLocaleString(undefined, {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })
                        : 'Scheduled'}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* A. Hero Greeting & Device Health Banner */}
        <section className="bg-gradient-to-r from-[#0F172A] via-[#1E1B4B] to-[#0F172A] rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-slate-800 relative overflow-hidden">
          {/* Subtle glow decoration */}
          <div className="absolute top-0 right-0 -mt-12 -mr-12 w-80 h-80 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 -mb-12 w-64 h-64 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Alphanumeric Student ID Badge */}
                <span className="px-3 py-1 rounded-full bg-slate-800/90 text-indigo-300 font-mono text-xs font-extrabold border border-slate-700 shadow-xs flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-indigo-400" />
                  <span>ID: {user?.studentId || 'VMAF-2026-001'}</span>
                </span>

                {/* Device Status Indicator */}
                <span className="px-3 py-1 rounded-full bg-slate-800/80 text-slate-300 text-xs font-semibold border border-slate-700/80 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-indigo-400" />
                  <span>
                    {computedMetrics.boundDevices}/{computedMetrics.maxDevices} Device Slots Bound
                  </span>
                </span>

                {/* Native Container Verification Pill */}
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                    isNative
                      ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isNative ? 'Protected Hardware Container Active' : 'Web Session'}</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white pt-1">
                Welcome back, {user?.fullName || 'Student'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
                Your enrolled course cohorts, video DRM progress, and accredited lecture curriculums are
                synchronized in your secure workspace.
              </p>
            </div>

            {/* Quick Overall Summary Metric */}
            <div className="bg-slate-900/80 backdrop-blur-md border border-slate-800 p-4 rounded-2xl flex items-center gap-4 shrink-0 shadow-lg">
              <div className="w-12 h-12 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-black text-lg">
                {computedMetrics.overallProgress}%
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Curriculum Complete
                </span>
                <span className="text-sm font-extrabold text-white block">
                  {computedMetrics.completedLectures} Lectures Mastered
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* B. Learning Progress KPI Row (4 Compact Elevated Cards) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Card 1: Active Enrolled Courses */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Active Enrolled
              </span>
              <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                <BookOpen className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">{computedMetrics.activeCourses}</span>
              <span className="text-xs font-medium text-slate-500">Course Cohorts</span>
            </div>
          </div>

          {/* Card 2: Completed Lectures Count */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Completed Lectures
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {computedMetrics.completedLectures}
              </span>
              <span className="text-xs font-medium text-slate-500">Lessons</span>
            </div>
          </div>

          {/* Card 3: Quizzes Passed */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Quizzes Passed
              </span>
              <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                <Award className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {computedMetrics.quizzesPassed}
              </span>
              <span className="text-xs font-medium text-slate-500">Assessments</span>
            </div>
          </div>

          {/* Card 4: Overall Curriculum Progress */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Overall Progress
              </span>
              <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black text-indigo-600">
                  {computedMetrics.overallProgress}%
                </span>
                <span className="text-[10px] font-bold text-slate-400">Accredited Track</span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, computedMetrics.overallProgress)}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Error Feedback */}
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-semibold flex items-center gap-3">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* C. Enrolled Course Cohorts Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-600/10 flex items-center justify-center text-indigo-600 font-bold">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Enrolled Course Cohorts
                </h2>
                <p className="text-xs text-slate-500">
                  Strictly verified student cohorts provisioned by administration
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
              {courses.length} Active {courses.length === 1 ? 'Cohort' : 'Cohorts'}
            </span>
          </div>

          {/* Skeleton Loaders */}
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 animate-pulse"
                >
                  <div className="h-44 bg-slate-200 rounded-2xl" />
                  <div className="space-y-2">
                    <div className="h-4 bg-slate-200 rounded-md w-3/4" />
                    <div className="h-3 bg-slate-200 rounded-md w-1/2" />
                  </div>
                  <div className="h-2 bg-slate-200 rounded-full w-full" />
                  <div className="h-10 bg-slate-200 rounded-xl" />
                </div>
              ))}
            </div>
          )}

          {/* D. Empty State Handling */}
          {!loading && courses.length === 0 && (
            <div className="bg-white rounded-3xl border border-slate-200/90 p-12 text-center shadow-xs space-y-4 max-w-2xl mx-auto my-8">
              <div className="w-16 h-16 rounded-3xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto">
                <BookOpen className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-black text-slate-900">No Active Course Cohorts Found</h3>
                <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                  Your courses are provisioned directly by administration after enrollment verification.
                  Please contact your campus coordinator to assign your student ID to course cohorts.
                </p>
              </div>
              <div className="pt-2">
                <a
                  href="/profile"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Verify Account & Hardware Binding</span>
                </a>
              </div>
            </div>
          )}

          {/* Enrolled Courses Grid: 1 col (mobile), 2 cols (tablet), 3 cols (desktop) */}
          {!loading && courses.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {courses.map((course, idx) => {
                const totalLessons = course.progress?.totalLessons || 0;
                const completedLessons = course.progress?.completedLessons || 0;
                const percentage = course.progress?.progressPercentage || 0;
                const days = course.daysRemaining;

                return (
                  <div
                    key={course.id}
                    className="group bg-white rounded-3xl border border-slate-200 hover:border-indigo-400 hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden"
                  >
                    <div>
                      {/* High-res Thumbnail placeholder with gradient overlay */}
                      <div
                        className={`h-44 bg-gradient-to-br ${getCardTheme(
                          idx
                        )} p-5 relative flex flex-col justify-between text-white overflow-hidden`}
                      >
                        {/* Decorative watermark */}
                        <div className="absolute right-2 -bottom-4 text-white/5 font-black text-7xl select-none pointer-events-none">
                          {idx + 1}
                        </div>

                        {/* Top Pills: Level and Expiration Timeline Pill */}
                        <div className="flex items-center justify-between gap-2 z-10">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/10 backdrop-blur-md border border-white/20 text-indigo-200">
                            Accredited Curriculum
                          </span>

                          {/* Expiration Timeline Pill */}
                          {days === null ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 backdrop-blur-md flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-indigo-300" />
                              <span>Lifetime Access</span>
                            </span>
                          ) : days <= 7 ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/30 text-amber-200 border border-amber-400/50 backdrop-blur-md animate-pulse flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-amber-300" />
                              <span>Expires in {days} days</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 backdrop-blur-md flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-emerald-300" />
                              <span>{days} days left</span>
                            </span>
                          )}
                        </div>

                        {/* Bottom Thumbnail Content */}
                        <div className="z-10 space-y-1">
                          <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                            Instructor: {course.instructor?.fullName || 'Faculty Member'}
                          </span>
                          <h3 className="text-base font-black leading-snug line-clamp-2 text-white group-hover:text-indigo-200 transition-colors">
                            {course.title}
                          </h3>
                        </div>
                      </div>

                      {/* Course Body Description & Progress Section */}
                      <div className="p-5 space-y-4">
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {course.description ||
                            'Comprehensive professional training module with hardware-protected DRM video streaming and interactive assessments.'}
                        </p>

                        {/* Progress Section */}
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                            <span>
                              {completedLessons} of {totalLessons} completed
                            </span>
                            <span className="font-extrabold text-indigo-600">{percentage}%</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                              style={{ width: `${Math.min(100, percentage)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Action Footer */}
                    <div className="px-5 pb-5 pt-0">
                      <a
                        href={`/student/courses/${course.id}`}
                        className="w-full py-3 bg-slate-900 hover:bg-indigo-600 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 group-hover:shadow-indigo-600/20"
                      >
                        <PlayCircle className="w-4 h-4 text-indigo-400 group-hover:text-white transition-colors" />
                        <span>Continue Course</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </StudentLayout>
  );
};
