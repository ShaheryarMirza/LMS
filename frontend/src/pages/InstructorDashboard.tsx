import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { InstructorLayout } from '../layouts/InstructorLayout';
import { useToast } from '../components/common/Toast';
import {
  Plus,
  BookOpen,
  LayoutGrid,
  List,
  CheckCircle2,
  Users,
  Video,
  Copy,
  Check,
  Edit3,
  Trash2,
  ExternalLink,
  MessageSquare,
  HelpCircle,
  Clock,
  Sparkles,
  AlertTriangle,
  X,
  Radio,
  FileVideo,
  Layers,
  ChevronRight,
  ShieldAlert,
  Play,
  Calendar,
} from 'lucide-react';

interface Course {
  id: string;
  courseCode?: string | null;
  title: string;
  description?: string | null;
  accessType?: string;
  status: 'DRAFT' | 'UNDER_REVIEW' | 'PUBLISHED' | 'ARCHIVED';
  isPublished: boolean;
  createdAt: string;
  modules?: Array<{
    id: string;
    lessons: Array<{ id: string }>;
  }>;
  _count?: {
    enrollments?: number;
    modules?: number;
  };
}

interface ZoomActivityItem {
  id: string;
  meetingTitle: string;
  matchedCourseCode: string;
  courseTitle: string;
  duration: string;
  status: 'READY' | 'PROCESSING' | 'PENDING' | 'FAILED';
  zoomMeetingId: string;
  timestamp: string;
}

interface RosterStudent {
  userId: string;
  fullName: string;
  email: string;
  enrolledAt: string;
  expiresAt: string | null;
  completedLessonsCount: number;
  totalLessonsCount: number;
  progressPercentage: number;
  lastActiveAt?: string | null;
}

export const InstructorDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [courses, setCourses] = useState<Course[]>([]);
  const [zoomActivity, setZoomActivity] = useState<ZoomActivityItem[]>([]);
  const [forumPendingCount, setForumPendingCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // View Toggle: Grid vs List
  const [viewMode, setViewMode] = useState<'GRID' | 'LIST'>('GRID');

  // Create Course Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [description, setDescription] = useState('');
  const [accessType, setAccessType] = useState<'FREE' | 'INVITE_ONLY'>('FREE');
  const [submitting, setSubmitting] = useState(false);

  // Cohort Roster Modal State
  const [showRosterModal, setShowRosterModal] = useState(false);
  const [selectedCourseForRoster, setSelectedCourseForRoster] = useState<Course | null>(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterList, setRosterList] = useState<RosterStudent[]>([]);

  // Live Session Modal State
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [selectedCourseForLive, setSelectedCourseForLive] = useState<Course | null>(null);
  const [liveSessionTitle, setLiveSessionTitle] = useState('');
  const [liveScheduleOption, setLiveScheduleOption] = useState<'NOW' | 'SCHEDULE'>('NOW');
  const [liveScheduledAt, setLiveScheduledAt] = useState('');
  const [startingLive, setStartingLive] = useState(false);
  const [scheduledSessions, setScheduledSessions] = useState<any[]>([]);
  const [startingScheduledId, setStartingScheduledId] = useState<string | null>(null);

  // Delete Confirmation State
  const [deleteCourseId, setDeleteCourseId] = useState<string | null>(null);
  const [deleteCourseTitle, setDeleteCourseTitle] = useState<string>('');
  const [deleting, setDeleting] = useState(false);

  // Copied code feedback tracking
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // Fetch initial data
  const fetchData = async () => {
    setLoading(true);
    try {
      const [coursesRes, zoomRes, forumRes, scheduledRes] = await Promise.allSettled([
        api.get('/courses'),
        api.get('/integrations/zoom/activity'),
        api.get('/forum/instructor-threads'),
        api.get('/live/sessions/scheduled'),
      ]);

      if (coursesRes.status === 'fulfilled') {
        setCourses(coursesRes.value.data?.data || []);
      }

      if (zoomRes.status === 'fulfilled') {
        setZoomActivity(zoomRes.value.data?.data || []);
      }

      if (forumRes.status === 'fulfilled') {
        const threads = forumRes.value.data?.data || [];
        // Count threads with 0 replies or marked unresolved
        const pending = threads.filter((t: any) => !t.replies || t.replies.length === 0).length;
        setForumPendingCount(pending);
      }

      if (scheduledRes.status === 'fulfilled') {
        setScheduledSessions(scheduledRes.value.data?.data || []);
      }
    } catch (err) {
      console.error('Failed to load instructor studio data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Quick Analytics Computation
  const analytics = useMemo(() => {
    const totalCourses = courses.length;
    const publishedCourses = courses.filter(
      (c) => c.status === 'PUBLISHED' || c.isPublished === true
    ).length;
    const totalStudents = courses.reduce((acc, c) => acc + (c._count?.enrollments || 0), 0);

    return {
      totalCourses,
      publishedCourses,
      totalStudents,
      pendingQuestions: forumPendingCount,
    };
  }, [courses, forumPendingCount]);

  // Copy Zoom Course Code to Clipboard
  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(`[${code}]`);
    setCopiedCodeId(id);
    showToast(`Zoom identifier [${code}] copied to clipboard!`, 'info');
    setTimeout(() => {
      setCopiedCodeId(null);
    }, 2000);
  };

  // Direct Publish Toggle without review friction
  const handleToggleStatus = async (course: Course) => {
    const isCurrentlyPublished = course.status === 'PUBLISHED' || course.isPublished;
    const newStatus = isCurrentlyPublished ? 'DRAFT' : 'PUBLISHED';

    try {
      await api.patch(`/courses/${course.id}/status`, {
        status: newStatus,
        isPublished: newStatus === 'PUBLISHED',
      });

      setCourses((prev) =>
        prev.map((c) =>
          c.id === course.id
            ? { ...c, status: newStatus, isPublished: newStatus === 'PUBLISHED' }
            : c
        )
      );

      showToast(
        newStatus === 'PUBLISHED'
          ? `"${course.title}" is now published and live!`
          : `"${course.title}" moved to draft status.`,
        'success'
      );
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update course status', 'error');
    }
  };

  // Create Course Handler
  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      const res = await api.post('/courses', {
        title: title.trim(),
        description: description.trim() || undefined,
        courseCode: courseCode.trim() ? courseCode.trim().toUpperCase() : undefined,
        accessType,
        isPublished: false,
      });

      const newCourse = res.data?.data;
      if (newCourse) {
        setCourses((prev) => [newCourse, ...prev]);
      } else {
        fetchData();
      }

      showToast('Course created successfully!', 'success');
      setTitle('');
      setCourseCode('');
      setDescription('');
      setAccessType('FREE');
      setShowCreateModal(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to create course', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Live Class Modal
  const handleOpenLiveModal = (course: Course) => {
    setSelectedCourseForLive(course);
    setLiveSessionTitle(`${course.title} - Live Interactive Class`);
    setLiveScheduleOption('NOW');
    setLiveScheduledAt('');
    setShowLiveModal(true);
  };

  // Start or Schedule Live Class
  const handleStartLiveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseForLive || !liveSessionTitle.trim() || startingLive) return;

    if (liveScheduleOption === 'SCHEDULE' && !liveScheduledAt) {
      showToast('Please select a date and time for the scheduled class', 'error');
      return;
    }

    setStartingLive(true);
    try {
      const payload: {
        courseId: string;
        title: string;
        startImmediately: boolean;
        scheduledAt?: string;
      } = {
        courseId: selectedCourseForLive.id,
        title: liveSessionTitle.trim(),
        startImmediately: liveScheduleOption === 'NOW',
      };

      if (liveScheduleOption === 'SCHEDULE') {
        payload.scheduledAt = new Date(liveScheduledAt).toISOString();
      }

      const res = await api.post('/live/sessions', payload);
      const session = res.data?.data;

      if (liveScheduleOption === 'SCHEDULE') {
        showToast('Live class scheduled! Enrolled students have been notified.', 'success');
        setShowLiveModal(false);
        setStartingLive(false);
        fetchData();
      } else {
        showToast('Live session created! Entering broadcast studio...', 'success');
        window.location.href = `/instructor/live/${session.id}`;
      }
    } catch (err: any) {
      console.error('Failed to create live session:', err);
      showToast(err.response?.data?.message || 'Failed to create live class', 'error');
      setStartingLive(false);
    }
  };

  // Start a scheduled live class immediately
  const handleGoLiveNow = async (sessionId: string) => {
    if (startingScheduledId) return;
    setStartingScheduledId(sessionId);
    try {
      await api.post(`/live/sessions/${sessionId}/start`);
      showToast('Live session started! Entering broadcast studio...', 'success');
      window.location.href = `/instructor/live/${sessionId}`;
    } catch (err: any) {
      console.error('Failed to start scheduled session:', err);
      showToast(err.response?.data?.message || 'Failed to start scheduled class', 'error');
      setStartingScheduledId(null);
    }
  };

  // Open Cohort Roster Modal
  const handleOpenRoster = async (course: Course) => {
    setSelectedCourseForRoster(course);
    setShowRosterModal(true);
    setRosterLoading(true);
    try {
      const res = await api.get(`/courses/${course.id}/roster`);
      setRosterList(res.data?.data?.roster || []);
    } catch (err: any) {
      showToast('Failed to load cohort roster', 'error');
      setRosterList([]);
    } finally {
      setRosterLoading(false);
    }
  };

  // Trigger Delete Confirmation
  const promptDeleteCourse = (course: Course) => {
    setDeleteCourseId(course.id);
    setDeleteCourseTitle(course.title);
  };

  // Confirm Delete Course
  const handleConfirmDelete = async () => {
    if (!deleteCourseId) return;
    setDeleting(true);
    try {
      await api.delete(`/courses/${deleteCourseId}`);
      setCourses((prev) => prev.filter((c) => c.id !== deleteCourseId));
      showToast('Course deleted successfully', 'success');
      setDeleteCourseId(null);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete course', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <InstructorLayout activeView="DASHBOARD">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* A. Workspace Header */}
        <div className="bg-gradient-to-r from-[#0F172A] via-[#1E1B4B] to-[#0F172A] rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <span className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 font-extrabold text-[10px] uppercase tracking-wider border border-indigo-400/30">
              Instructor Studio Workspace
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Studio Course Portfolio
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
              Manage course curriculums, view student cohorts, and configure automated Zoom lecture
              recordings with DRM hardware protection.
            </p>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Course</span>
          </button>
        </div>

        {/* B. Studio Quick Analytics Bar (4 Stat Cards) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Card 1: Total Courses Authored */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total Authored
              </span>
              <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                <BookOpen className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">{analytics.totalCourses}</span>
              <span className="text-xs font-medium text-slate-500">Courses</span>
            </div>
          </div>

          {/* Card 2: Published Courses */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Published & Live
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-600">
                {analytics.publishedCourses}
              </span>
              <span className="text-xs font-medium text-slate-500">Active</span>
            </div>
          </div>

          {/* Card 3: Total Enrolled Students */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Enrolled Cohorts
              </span>
              <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">{analytics.totalStudents}</span>
              <span className="text-xs font-medium text-slate-500">Students</span>
            </div>
          </div>

          {/* Card 4: Pending Forum Questions */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Pending Questions
              </span>
              <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                <MessageSquare className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-amber-600">
                {analytics.pendingQuestions}
              </span>
              <span className="text-xs font-medium text-slate-500">Unanswered</span>
            </div>
          </div>
        </section>

        {/* D. Automated Zoom Ingestion Activity Widget */}
        <section className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <Radio className="w-5 h-5 text-indigo-600 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                  <span>Automated Zoom Ingestion Pipeline</span>
                  <div className="group relative cursor-pointer">
                    <HelpCircle className="w-3.5 h-3.5 text-slate-400 hover:text-indigo-600 transition-colors" />
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block w-72 p-3 bg-slate-900 text-white text-[11px] rounded-xl shadow-xl z-30 pointer-events-none leading-relaxed border border-slate-700">
                      <strong>How Zoom Mapping Works:</strong> Zoom meeting recordings with title
                      prefixes like <code className="text-indigo-300">[ASD-01] Lecture 1</code> are
                      automatically routed into the corresponding course matching that course code,
                      then encrypted with AES-128 HLS for DRM protection.
                    </div>
                  </div>
                </h3>
                <p className="text-xs text-slate-500">
                  Real-time recording ingestion and automated DRM video encryption
                </p>
              </div>
            </div>

            <span className="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-indigo-500" />
              <span>AES-128 HLS DRM Active</span>
            </span>
          </div>

          {zoomActivity.length === 0 ? (
            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 text-center space-y-1.5">
              <p className="text-xs font-bold text-slate-700">No Recent Zoom Webhook Ingestions</p>
              <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                Host your Zoom meeting and name it with a course code tag like{' '}
                <span className="font-mono font-bold text-indigo-600">[ASD-01] Lecture Title</span>.
                Upon cloud recording completion, it will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] font-extrabold tracking-wider">
                    <th className="py-2.5 px-3">Lecture Title</th>
                    <th className="py-2.5 px-3">Mapped Course Code</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3">Pipeline Status</th>
                    <th className="py-2.5 px-3 text-right">Ingestion ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {zoomActivity.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 font-bold text-slate-900 flex items-center gap-2">
                        <FileVideo className="w-4 h-4 text-indigo-500 shrink-0" />
                        <span className="truncate max-w-xs">{item.meetingTitle}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono text-[11px] font-bold border border-slate-200">
                          {item.matchedCourseCode}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-medium">{item.duration}</td>
                      <td className="py-3 px-3">
                        {item.status === 'READY' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            READY (DRM Encrypted)
                          </span>
                        ) : item.status === 'PROCESSING' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-100 text-indigo-800 border border-indigo-200 animate-pulse">
                            TRANSCODING
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-700 border border-slate-200">
                            {item.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[11px] text-slate-400">
                        {item.zoomMeetingId ? `Zoom #${item.zoomMeetingId}` : item.id.substring(0, 8)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* C. Course Portfolio Management Table / Grid */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-600/10 flex items-center justify-center text-indigo-600 font-bold">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Course Portfolio Management
                </h2>
                <p className="text-xs text-slate-500">
                  Switch view format, toggle publishing states, and inspect cohort rosters
                </p>
              </div>
            </div>

            {/* View Mode Switcher */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-slate-600 border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('GRID')}
                className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  viewMode === 'GRID' ? 'bg-white text-indigo-600 shadow-xs' : 'hover:text-slate-900'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden sm:inline">Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('LIST')}
                className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  viewMode === 'LIST' ? 'bg-white text-indigo-600 shadow-xs' : 'hover:text-slate-900'
                }`}
                title="Table View"
              >
                <List className="w-4 h-4" />
                <span className="hidden sm:inline">Table</span>
              </button>
            </div>
          </div>

          {/* Loading Skeleton */}
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4 animate-pulse"
                >
                  <div className="h-6 bg-slate-200 rounded-md w-3/4" />
                  <div className="h-4 bg-slate-200 rounded-md w-1/2" />
                  <div className="h-10 bg-slate-200 rounded-xl" />
                </div>
              ))}
            </div>
          )}

          {/* Empty Courses State */}
          {!loading && courses.length === 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4 max-w-xl mx-auto my-6 shadow-xs">
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto">
                <BookOpen className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900">No Courses Created Yet</h3>
                <p className="text-xs text-slate-500">
                  Create your first course to begin authoring modules and attaching Zoom lecture
                  recordings.
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-600/20 transition-all inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Course</span>
              </button>
            </div>
          )}

          {/* UPCOMING SCHEDULED CLASSES */}
          {scheduledSessions.length > 0 && (
            <section className="bg-white rounded-3xl border border-indigo-200 shadow-xs p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-black text-slate-900">Upcoming Scheduled Classes</h2>
                    <p className="text-[11px] text-slate-500">
                      1-hour email reminders are dispatched automatically before start time
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                  {scheduledSessions.length} Scheduled
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {scheduledSessions.map((session) => (
                  <div
                    key={session.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block truncate">
                        {session.course?.title}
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
                    <button
                      type="button"
                      onClick={() => handleGoLiveNow(session.id)}
                      disabled={startingScheduledId === session.id}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>{startingScheduledId === session.id ? 'Starting...' : 'Go Live Now'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* GRID VIEW */}
          {!loading && viewMode === 'GRID' && courses.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {courses.map((course) => {
                const isPub = course.status === 'PUBLISHED' || course.isPublished;
                const moduleCount = course.modules?.length ?? course._count?.modules ?? 0;
                const studentCount = course._count?.enrollments ?? 0;
                const totalLessons = course.modules?.reduce((acc, m) => acc + m.lessons.length, 0) ?? 0;

                return (
                  <div
                    key={course.id}
                    className="bg-white rounded-3xl border border-slate-200/90 hover:border-indigo-400 hover:shadow-xl transition-all duration-300 p-6 flex flex-col justify-between space-y-5 group"
                  >
                    <div className="space-y-4">
                      {/* Top Header: Zoom ID Chip & Status Toggle Pill */}
                      <div className="flex items-center justify-between gap-2">
                        {course.courseCode ? (
                          <button
                            type="button"
                            onClick={() => handleCopyCode(course.courseCode!, course.id)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-[11px] font-mono font-bold flex items-center gap-1.5 transition-colors"
                            title="Click to copy Zoom recording mapping code"
                          >
                            <span>Zoom ID: [{course.courseCode}]</span>
                            {copiedCodeId === course.id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3 text-slate-400" />
                            )}
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-medium">No Code Set</span>
                        )}

                        {/* Status Toggle Pill: Clickable badge */}
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(course)}
                          className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all border ${
                            isPub
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                          }`}
                          title="Click to toggle publish status"
                        >
                          {isPub ? '● PUBLISHED' : '○ DRAFT'}
                        </button>
                      </div>

                      {/* Course Title & Description */}
                      <div className="space-y-1.5">
                        <h3 className="text-base font-black text-slate-900 group-hover:text-indigo-600 transition-colors leading-snug line-clamp-2">
                          {course.title}
                        </h3>
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {course.description || 'No description provided.'}
                        </p>
                      </div>

                      {/* Course Metrics */}
                      <div className="grid grid-cols-3 gap-2 py-3 px-3.5 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Modules
                          </span>
                          <span className="text-xs font-black text-slate-800">{moduleCount}</span>
                        </div>
                        <div className="border-x border-slate-200/70">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Lessons
                          </span>
                          <span className="text-xs font-black text-slate-800">{totalLessons}</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Students
                          </span>
                          <span className="text-xs font-black text-indigo-600">{studentCount}</span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Actions Footer */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenLiveModal(course)}
                        className="py-2.5 px-3 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5"
                        title="Start LiveKit WebRTC Live Class"
                      >
                        <Radio className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                        <span>Go Live</span>
                      </button>

                      <a
                        href={
                          course.modules?.[0]?.lessons?.[0]?.id
                            ? `/student/courses/${course.id}/lessons/${course.modules[0].lessons[0].id}`
                            : `/student/courses/${course.id}`
                        }
                        className="py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs rounded-xl border border-emerald-200 transition-all flex items-center justify-center gap-1.5"
                        title="Watch lectures as an instructor"
                      >
                        <Play className="w-3.5 h-3.5 fill-emerald-600 text-emerald-600" />
                        <span>Watch</span>
                      </a>

                      <a
                        href={`/instructor/courses/${course.id}`}
                        className="flex-1 py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Studio</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleOpenRoster(course)}
                        className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition-all flex items-center gap-1.5"
                        title="View Enrolled Students"
                      >
                        <Users className="w-3.5 h-3.5 text-slate-500" />
                        <span className="hidden sm:inline">Roster</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => promptDeleteCourse(course)}
                        className="p-2.5 bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl border border-slate-200 hover:border-rose-200 transition-all"
                        title="Delete Course"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* LIST / TABLE VIEW */}
          {!loading && viewMode === 'LIST' && courses.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-extrabold tracking-wider">
                    <tr>
                      <th className="py-3 px-5">Course Title</th>
                      <th className="py-3 px-4">Zoom Code</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-center">Modules</th>
                      <th className="py-3 px-4 text-center">Enrolled</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {courses.map((course) => {
                      const isPub = course.status === 'PUBLISHED' || course.isPublished;
                      const moduleCount = course.modules?.length ?? course._count?.modules ?? 0;
                      const studentCount = course._count?.enrollments ?? 0;

                      return (
                        <tr key={course.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3.5 px-5 font-bold text-slate-900 max-w-xs truncate">
                            <a
                              href={`/instructor/courses/${course.id}`}
                              className="hover:text-indigo-600 transition-colors"
                            >
                              {course.title}
                            </a>
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            {course.courseCode ? (
                              <button
                                type="button"
                                onClick={() => handleCopyCode(course.courseCode!, course.id)}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-[11px] font-bold"
                              >
                                <span>[{course.courseCode}]</span>
                                {copiedCodeId === course.id ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3 text-slate-400" />
                                )}
                              </button>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(course)}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                isPub
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {isPub ? 'PUBLISHED' : 'DRAFT'}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                            {moduleCount}
                          </td>
                          <td className="py-3.5 px-4 text-center font-bold text-indigo-600">
                            {studentCount}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenLiveModal(course)}
                                className="px-2.5 py-1.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-extrabold text-xs rounded-lg transition-all flex items-center gap-1.5 shadow-xs"
                                title="Start Live Class"
                              >
                                <Radio className="w-3 h-3 text-amber-300 animate-pulse" />
                                <span>Go Live</span>
                              </button>
                              <a
                                href={
                                  course.modules?.[0]?.lessons?.[0]?.id
                                    ? `/student/courses/${course.id}/lessons/${course.modules[0].lessons[0].id}`
                                    : `/student/courses/${course.id}`
                                }
                                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs rounded-lg border border-emerald-200 transition-all flex items-center gap-1"
                                title="Watch lectures as an instructor"
                              >
                                <Play className="w-3 h-3 fill-emerald-600 text-emerald-600" />
                                <span>Watch</span>
                              </a>
                              <a
                                href={`/instructor/courses/${course.id}`}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-all"
                              >
                                Builder
                              </a>
                              <button
                                type="button"
                                onClick={() => handleOpenRoster(course)}
                                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg border border-slate-200 transition-all"
                              >
                                Roster
                              </button>
                              <button
                                type="button"
                                onClick={() => promptDeleteCourse(course)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* CREATE COURSE MODAL */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-xl font-black text-slate-900">Create New Course</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Configure curriculum details and optional Zoom integration code
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateCourse} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Course Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Advanced Corporate Taxation 2026"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Course Code / Zoom ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    placeholder="e.g. TAX-202"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 uppercase"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Used to automatically bind Zoom cloud recordings titled{' '}
                    <code>[{courseCode || 'CODE'}] Lecture Name</code>.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Course Description
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Provide curriculum scope, learning objectives, and cohort overview..."
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Cohort Access Policy
                  </label>
                  <select
                    value={accessType}
                    onChange={(e) => setAccessType(e.target.value as any)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  >
                    <option value="FREE">Open Cohort (Standard)</option>
                    <option value="INVITE_ONLY">Invite Only / Administration Restricted</option>
                  </select>
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-600/30 transition-all disabled:opacity-50"
                  >
                    {submitting ? 'Creating Course...' : 'Create Course'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* COHORT ROSTER MODAL */}
        {showRosterModal && selectedCourseForRoster && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-5 max-h-[85vh] flex flex-col">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">
                    Cohort Student Roster
                  </span>
                  <h3 className="text-xl font-black text-slate-900">
                    {selectedCourseForRoster.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRosterModal(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {rosterLoading ? (
                <div className="p-8 text-center text-slate-400 text-xs animate-pulse">
                  Loading student roster and expiration dates...
                </div>
              ) : rosterList.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                  <p className="font-bold text-slate-800">No Enrolled Students Yet</p>
                  <p className="text-[11px] text-slate-500">
                    Students can be assigned to this cohort in the Studio Builder or via Admin
                    Enrollments.
                  </p>
                </div>
              ) : (
                <div className="overflow-y-auto flex-1 pr-1">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="py-2.5 px-3">Student</th>
                        <th className="py-2.5 px-3">Enrolled At</th>
                        <th className="py-2.5 px-3">Expiration</th>
                        <th className="py-2.5 px-3 text-right">Progress</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rosterList.map((st) => (
                        <tr key={st.userId} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3">
                            <p className="font-bold text-slate-900">{st.fullName}</p>
                            <p className="text-[10px] text-slate-500 font-mono">{st.email}</p>
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {new Date(st.enrolledAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-3">
                            {st.expiresAt ? (
                              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold text-[10px] border border-amber-200">
                                {new Date(st.expiresAt).toLocaleDateString()}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[10px] border border-emerald-200">
                                Lifetime
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-extrabold text-indigo-600">
                            {st.progressPercentage}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Total Active Students: {rosterList.length}</span>
                <button
                  type="button"
                  onClick={() => setShowRosterModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl"
                >
                  Close Roster
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DELETE CONFIRMATION MODAL */}
        {deleteCourseId && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                <Trash2 className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-black text-slate-900">Delete Course Curriculum?</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to permanently delete <strong>"{deleteCourseTitle}"</strong>?
                  All attached modules, lesson structures, and DRM video references will be removed.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteCourseId(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md transition-all disabled:opacity-50"
                >
                  {deleting ? 'Deleting...' : 'Yes, Delete Course'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* START LIVE INTERACTIVE CLASS MODAL */}
        {showLiveModal && selectedCourseForLive && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                    <Radio className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-900">Start Live Interactive Class</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Broadcast LiveKit WebRTC video, audio & screenshare
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLiveModal(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                  Target Course Cohort
                </span>
                <span className="text-sm font-black text-slate-800 block">
                  {selectedCourseForLive.title}
                </span>
              </div>

              <form onSubmit={handleStartLiveSession} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Live Session Topic / Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={liveSessionTitle}
                    onChange={(e) => setLiveSessionTitle(e.target.value)}
                    placeholder="e.g. Q&A Workshop: Section 3 Case Study"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Schedule Option
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLiveScheduleOption('NOW')}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                        liveScheduleOption === 'NOW'
                          ? 'bg-rose-50 border-rose-500 text-rose-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>Start Live Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLiveScheduleOption('SCHEDULE')}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                        liveScheduleOption === 'SCHEDULE'
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Schedule for Date &amp; Time</span>
                    </button>
                  </div>
                </div>

                {liveScheduleOption === 'SCHEDULE' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Scheduled Date &amp; Time *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={liveScheduledAt}
                      onChange={(e) => setLiveScheduledAt(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                    />
                  </div>
                )}

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 space-y-1">
                  <span className="font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Live Class Features</span>
                  </span>
                  <p className="text-[11px] text-amber-700 leading-relaxed">
                    Enrolled students will see real-time live banners on their dashboards. Student
                    screens will have active forensic watermarking and Bandicam/OS recording blackout.
                  </p>
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowLiveModal(false)}
                    disabled={startingLive}
                    className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      startingLive ||
                      !liveSessionTitle.trim() ||
                      (liveScheduleOption === 'SCHEDULE' && !liveScheduledAt)
                    }
                    className={`px-5 py-2.5 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2 ${
                      liveScheduleOption === 'SCHEDULE'
                        ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/25'
                        : 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 shadow-rose-600/25'
                    }`}
                  >
                    {liveScheduleOption === 'SCHEDULE' ? (
                      <>
                        <Calendar className="w-4 h-4" />
                        <span>{startingLive ? 'Scheduling...' : 'Schedule Live Class'}</span>
                      </>
                    ) : (
                      <>
                        <Radio className="w-4 h-4 text-amber-300 animate-pulse" />
                        <span>{startingLive ? 'Launching Broadcast Studio...' : 'Launch Live Studio'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </InstructorLayout>
  );
};
