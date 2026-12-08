import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../services/api';
import { AdminLayout, AdminTab } from '../layouts/AdminLayout';
import { useAuth } from '../context/AuthContext';
import { AdminUsers } from './AdminUsers';
import { AdminZoomSettings } from './AdminZoomSettings';
import {
  GraduationCap,
  Users,
  Search,
  Filter,
  UserPlus,
  Trash2,
  Upload,
  FileText,
  CheckCircle,
  XCircle,
  AlertCircle,
  Calendar,
  Mail,
  BookOpen,
  X,
  ChevronDown,
  Clock,
  Sparkles,
  Info,
} from 'lucide-react';

interface EnrollmentRecord {
  id: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  studentId?: string | null;
  courseId: string;
  courseTitle: string;
  courseStatus: string;
  enrolledAt: string;
  expiresAt: string | null;
}

interface CourseSummary {
  id: string;
  courseCode?: string | null;
  title: string;
  accessType: string;
  status: string;
  totalEnrolled: number;
}

interface StudentOption {
  id: string;
  fullName: string;
  email: string;
  studentId?: string | null;
}

interface AdminDashboardProps {
  accessWarning?: string | null;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ accessWarning: initialWarning }) => {
  const { user } = useAuth();

  // Determine initial tab from current browser URL
  const getTabFromUrl = (): AdminTab => {
    const p = window.location.pathname;
    if (p.includes('/admin/enrollments')) return 'ENROLLMENTS';
    if (p.includes('/admin/zoom')) return 'ZOOM';
    return 'USERS';
  };

  const [activeTab, setActiveTab] = useState<AdminTab>(getTabFromUrl());

  // Access warning notification
  const [accessWarning, setAccessWarning] = useState<string | null>(initialWarning || null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ---------------------------------------------------------------------------
  // ENROLLMENT & ROSTER MANAGEMENT STATE
  // ---------------------------------------------------------------------------
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false);

  // Filters
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Single Enroll Modal
  const [showSingleEnrollModal, setShowSingleEnrollModal] = useState(false);
  const [enrollCourseId, setEnrollCourseId] = useState('');
  const [enrollStudentId, setEnrollStudentId] = useState('');
  const [enrollStudentEmail, setEnrollStudentEmail] = useState('');
  const [durationPreset, setDurationPreset] = useState<string>('3_MONTHS');
  const [enrollExpiresAt, setEnrollExpiresAt] = useState('');
  const [singleEnrollSubmitting, setSingleEnrollSubmitting] = useState(false);

  // Batch CSV Enroll Modal
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchCourseId, setBatchCourseId] = useState('');
  const [csvContent, setCsvContent] = useState('');
  const [parsedEmails, setParsedEmails] = useState<string[]>([]);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [batchSummary, setBatchSummary] = useState<any>(null);

  // Remove Student Confirmation Prompt
  const [studentToRemove, setStudentToRemove] = useState<EnrollmentRecord | null>(null);
  const [removeSubmitting, setRemoveSubmitting] = useState(false);

  // ---------------------------------------------------------------------------
  // DATA FETCHING
  // ---------------------------------------------------------------------------
  const fetchEnrollmentData = async () => {
    setEnrollmentsLoading(true);
    try {
      const res = await api.get('/admin/enrollments');
      const data = res.data.data;
      setEnrollments(data.enrollments || []);
      setCourses(data.courses || []);
      setStudents(data.students || []);
    } catch (err: any) {
      setBannerMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to fetch enrollment management data',
      });
    } finally {
      setEnrollmentsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'ENROLLMENTS') {
      fetchEnrollmentData();
    }
    if (activeTab === 'ZOOM' && user && user.role !== 'SUPER_ADMIN') {
      setActiveTab('USERS');
      window.history.replaceState({}, '', '/admin/users');
      setBannerMsg({
        type: 'error',
        text: 'Access restricted: Zoom Cloud integration settings are strictly reserved for Super Admins.',
      });
    }
  }, [activeTab, user]);

  // Listen to browser popstate (back/forward navigation)
  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getTabFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // ---------------------------------------------------------------------------
  // ENROLLMENT ACTIONS
  // ---------------------------------------------------------------------------
  const handleSingleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollCourseId) {
      setBannerMsg({ type: 'error', text: 'Please select a course' });
      return;
    }
    if (!enrollStudentId && !enrollStudentEmail) {
      setBannerMsg({ type: 'error', text: 'Please select a student or enter a valid student ID / email' });
      return;
    }

    setSingleEnrollSubmitting(true);
    try {
      const payload: {
        studentId?: string;
        userId?: string;
        durationMonths?: number;
        customExpiresAt?: string;
      } = {
        studentId: enrollStudentId || enrollStudentEmail || undefined,
      };

      if (durationPreset === '1_MONTH') {
        payload.durationMonths = 1;
      } else if (durationPreset === '3_MONTHS') {
        payload.durationMonths = 3;
      } else if (durationPreset === '6_MONTHS') {
        payload.durationMonths = 6;
      } else if (durationPreset === '12_MONTHS') {
        payload.durationMonths = 12;
      } else if (durationPreset === 'CUSTOM' && enrollExpiresAt) {
        payload.customExpiresAt = new Date(enrollExpiresAt).toISOString();
      }
      // If durationPreset is 'LIFETIME', neither durationMonths nor customExpiresAt is sent (lifetime access)

      await api.post(`/admin/courses/${enrollCourseId}/enroll`, payload);
      setBannerMsg({ type: 'success', text: 'Student successfully enrolled into course with configured access timeline!' });
      setShowSingleEnrollModal(false);
      setEnrollCourseId('');
      setEnrollStudentId('');
      setEnrollStudentEmail('');
      setDurationPreset('3_MONTHS');
      setEnrollExpiresAt('');
      fetchEnrollmentData();
    } catch (err: any) {
      setBannerMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to enroll student',
      });
    } finally {
      setSingleEnrollSubmitting(false);
    }
  };

  const handleCsvTextChange = (text: string) => {
    setCsvContent(text);
    const emails = text
      .split(/[\n,;\t]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.length > 3 && e.includes('@'));
    setParsedEmails(Array.from(new Set(emails)));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        handleCsvTextChange(content);
      }
    };
    reader.readAsText(file);
  };

  const handleExecuteBatchEnrollment = async () => {
    if (!batchCourseId) {
      setBannerMsg({ type: 'error', text: 'Please select a target course for batch enrollment' });
      return;
    }
    if (parsedEmails.length === 0) {
      setBannerMsg({ type: 'error', text: 'No valid student email addresses parsed' });
      return;
    }

    setBatchSubmitting(true);
    setBatchSummary(null);
    try {
      const res = await api.post(`/admin/courses/${batchCourseId}/enroll-batch`, {
        studentIds: parsedEmails,
      });
      const data = res.data.data;
      setBatchSummary(data);
      setBannerMsg({
        type: 'success',
        text: `Batch enrollment complete! ${data.enrolledCount} enrolled, ${data.skipped?.length || 0} skipped.`,
      });
      fetchEnrollmentData();
    } catch (err: any) {
      setBannerMsg({
        type: 'error',
        text: err.response?.data?.message || 'Batch enrollment execution failed',
      });
    } finally {
      setBatchSubmitting(false);
    }
  };

  const handleRevokeEnrollment = async () => {
    if (!studentToRemove) return;
    setRemoveSubmitting(true);
    try {
      await api.delete(`/admin/courses/${studentToRemove.courseId}/enroll/${studentToRemove.userId}`);
      setBannerMsg({
        type: 'success',
        text: `Enrollment for ${studentToRemove.studentName} in "${studentToRemove.courseTitle}" was successfully revoked.`,
      });
      setStudentToRemove(null);
      fetchEnrollmentData();
    } catch (err: any) {
      setBannerMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to revoke student enrollment',
      });
    } finally {
      setRemoveSubmitting(false);
    }
  };

  // Filtered Enrollments List
  const filteredEnrollments = useMemo(() => {
    return enrollments.filter((item) => {
      const matchesCourse = selectedCourseFilter === 'ALL' || item.courseId === selectedCourseFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.studentName.toLowerCase().includes(q) ||
        item.studentEmail.toLowerCase().includes(q) ||
        item.courseTitle.toLowerCase().includes(q);
      return matchesCourse && matchesSearch;
    });
  }, [enrollments, selectedCourseFilter, searchQuery]);

  return (
    <AdminLayout activeTab={activeTab} setActiveTab={setActiveTab}>
      <div className="space-y-6">
        {/* Security Access Warning Toast / Banner (if redirected from forbidden course/lesson routes) */}
        {accessWarning && (
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl flex items-start gap-3 text-amber-900 shadow-xs">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Administrative Access Boundary
              </h4>
              <p className="text-xs font-medium text-amber-700 mt-0.5">{accessWarning}</p>
            </div>
            <button
              onClick={() => setAccessWarning(null)}
              className="text-amber-500 hover:text-amber-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Global Feedback Banner */}
        {bannerMsg && (
          <div
            className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between border shadow-xs ${
              bannerMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {bannerMsg.type === 'success' ? (
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-600" />
              )}
              <span>{bannerMsg.text}</span>
            </div>
            <button
              onClick={() => setBannerMsg(null)}
              className="font-bold underline text-slate-500 hover:text-slate-800"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ================================================================= */}
        {/* VIEW 0: USER PROVISIONING & DEVICE GOVERNANCE                     */}
        {/* ================================================================= */}
        {activeTab === 'USERS' && (
          <AdminUsers
            onNotify={(msg) => setBannerMsg(msg)}
          />
        )}



        {/* ================================================================= */}
        {/* VIEW 2: ENROLLMENT & ROSTER MANAGEMENT                            */}
        {/* ================================================================= */}
        {activeTab === 'ENROLLMENTS' && (
          <div className="space-y-4">
            {/* Top Action Bar with Action Buttons and Minimal Stats */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-indigo-600" />
                  Enrollment & Roster Governance
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Manage student course allocations, grant time-bound access, and perform batch enrollments.
                </p>
                <div className="flex items-center gap-2 mt-2.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200/80">
                    Total Enrollments: <strong className="text-slate-800 font-bold">{enrollments.length}</strong>
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200/80">
                    Active Courses: <strong className="text-slate-800 font-bold">{courses.length}</strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowBatchModal(true)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 shadow-2xs transition-all flex items-center gap-2"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-600" />
                  <span>Batch Enroll</span>
                </button>

                <button
                  onClick={() => setShowSingleEnrollModal(true)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/25 transition-all flex items-center gap-2"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Enroll Student</span>
                </button>
              </div>
            </div>

            {/* Filter and Search Bar directly beneath main header */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1 min-w-[280px]">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by student name, email, or course..."
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Course Selection Dropdown */}
                <div className="relative min-w-[200px]">
                  <select
                    value={selectedCourseFilter}
                    onChange={(e) => setSelectedCourseFilter(e.target.value)}
                    className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="ALL">All Courses ({courses.length})</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} {c.courseCode ? `[${c.courseCode}]` : ''} ({c.totalEnrolled})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="text-xs text-slate-500 font-medium">
                Showing <span className="font-bold text-slate-800">{filteredEnrollments.length}</span> enrollments
              </div>
            </div>

            {/* Enrolled Students Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              {enrollmentsLoading ? (
                <div className="p-12 text-center text-slate-400 text-xs animate-pulse">
                  Loading enrollment records...
                </div>
              ) : filteredEnrollments.length === 0 ? (
                <div className="p-16 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3 border border-slate-200">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">No Enrolled Students Found</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    {searchQuery || selectedCourseFilter !== 'ALL'
                      ? 'No students matched the current search or course filter.'
                      : 'Enroll students using the "+ Enroll Student" or "Batch Enroll" actions above.'}
                  </p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="px-6 py-3.5">Student Name</th>
                      <th className="px-6 py-3.5">Student Email</th>
                      <th className="px-6 py-3.5">Course Title</th>
                      <th className="px-6 py-3.5">Enrollment Date</th>
                      <th className="px-6 py-3.5">Access Duration</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredEnrollments.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-900 flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-extrabold flex items-center justify-center text-xs shrink-0">
                            {item.studentName.charAt(0)}
                          </div>
                          <div>
                            <span className="block font-bold">{item.studentName}</span>
                            <span className="text-[10px] text-slate-400 font-normal">ID: {item.userId.slice(0, 8)}...</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-slate-600 font-mono text-[11px]">{item.studentEmail}</td>
                        <td className="px-6 py-4 text-slate-800 font-medium">
                          <span className="block truncate max-w-[200px]" title={item.courseTitle}>
                            {item.courseTitle}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-500">
                          {new Date(item.enrolledAt).toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="px-6 py-4">
                          {(() => {
                            if (!item.expiresAt) {
                              return (
                                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  Lifetime Access
                                </span>
                              );
                            }
                            const now = new Date().getTime();
                            const exp = new Date(item.expiresAt).getTime();
                            const diffDays = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
                            const isExpired = diffDays <= 0;

                            if (isExpired) {
                              return (
                                <div className="space-y-0.5">
                                  <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold inline-flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                    Access Expired
                                  </span>
                                  <span className="block text-[10px] text-slate-400 font-mono">
                                    {new Date(item.expiresAt).toLocaleDateString()}
                                  </span>
                                </div>
                              );
                            }

                            return (
                              <div className="space-y-0.5">
                                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-emerald-600" />
                                  <span>{diffDays} days left</span>
                                </span>
                                <span className="block text-[10px] text-slate-500 font-mono">
                                  Until {new Date(item.expiresAt).toLocaleDateString()}
                                </span>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => setStudentToRemove(item)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 font-bold rounded-xl border border-rose-200 hover:border-rose-600 transition-all text-xs inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Student</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* --------------------------------------------------------------- */}
            {/* MODAL 1: SINGLE ENROLL STUDENT MODAL                             */}
            {/* --------------------------------------------------------------- */}
            {showSingleEnrollModal && (
              <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
                        <UserPlus className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-slate-900 text-sm">Enroll Student</h3>
                        <p className="text-[11px] text-slate-500">Assign a student to a course with instant access</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setShowSingleEnrollModal(false)}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleSingleEnroll} className="space-y-4">
                    {/* Course Selection */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Target Course</label>
                      <select
                        required
                        value={enrollCourseId}
                        onChange={(e) => setEnrollCourseId(e.target.value)}
                        className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                      >
                        <option value="">-- Select Course --</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} {c.courseCode ? `[${c.courseCode}]` : ''} ({c.accessType})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Student Selection (from active students) */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Select Existing Student
                      </label>
                      <select
                        value={enrollStudentId}
                        onChange={(e) => {
                          setEnrollStudentId(e.target.value);
                          if (e.target.value) setEnrollStudentEmail('');
                        }}
                        className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                      >
                        <option value="">-- Choose registered student --</option>
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.fullName} ({s.email})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-px bg-slate-200"></div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">or enter email</span>
                      <div className="flex-1 h-px bg-slate-200"></div>
                    </div>

                    {/* Or Manual Email */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Student Email Address</label>
                      <input
                        type="email"
                        value={enrollStudentEmail}
                        onChange={(e) => {
                          setEnrollStudentEmail(e.target.value);
                          if (e.target.value) setEnrollStudentId('');
                        }}
                        placeholder="student@example.com"
                        className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                      />
                    </div>

                    {/* Access Duration Preset Dropdown */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Access Duration Timeline *
                      </label>
                      <select
                        value={durationPreset}
                        onChange={(e) => setDurationPreset(e.target.value)}
                        className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                      >
                        <option value="1_MONTH">1 Month Access (30 Days)</option>
                        <option value="3_MONTHS">3 Months Access (90 Days - Standard)</option>
                        <option value="6_MONTHS">6 Months Access (180 Days)</option>
                        <option value="12_MONTHS">1 Year Access (365 Days)</option>
                        <option value="LIFETIME">Lifetime / Unlimited Access</option>
                        <option value="CUSTOM">Custom Expiration Date...</option>
                      </select>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Determines the time-bound validity period for this student's access.
                      </p>
                    </div>

                    {/* Custom Expiration Date Picker (Shown when CUSTOM is selected) */}
                    {durationPreset === 'CUSTOM' && (
                      <div className="animate-in fade-in duration-150">
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Specify Custom Expiration Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={enrollExpiresAt}
                          onChange={(e) => setEnrollExpiresAt(e.target.value)}
                          className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setShowSingleEnrollModal(false)}
                        className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={singleEnrollSubmitting}
                        className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md shadow-indigo-600/20 transition-all text-xs disabled:opacity-50"
                      >
                        {singleEnrollSubmitting ? 'Enrolling...' : 'Confirm Enrollment'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* --------------------------------------------------------------- */}
            {/* MODAL 2: BATCH CSV ENROLLMENT MODAL                              */}
            {/* --------------------------------------------------------------- */}
            {showBatchModal && (
              <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl max-w-xl w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-slate-900 text-sm">Batch CSV Student Enrollment</h3>
                        <p className="text-[11px] text-slate-500">Bulk register multiple student emails simultaneously</p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setShowBatchModal(false);
                        setBatchSummary(null);
                      }}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {batchSummary ? (
                    <div className="space-y-4">
                      <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl">
                        <h4 className="font-bold text-emerald-900 text-xs flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                          Batch Enrollment Completed Successfully!
                        </h4>
                        <div className="mt-2 text-xs text-emerald-800 space-y-1">
                          <p>
                            • Students Enrolled:{' '}
                            <span className="font-bold">{batchSummary.enrolledCount}</span>
                          </p>
                          <p>
                            • Total Emails Submitted:{' '}
                            <span className="font-bold">{batchSummary.requestedEmailsCount}</span>
                          </p>
                          <p>
                            • Found In Database:{' '}
                            <span className="font-bold">{batchSummary.foundUsersCount}</span>
                          </p>
                        </div>
                      </div>

                      {batchSummary.skippedEmails && batchSummary.skippedEmails.length > 0 && (
                        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl">
                          <h5 className="font-bold text-amber-900 text-xs flex items-center gap-1.5">
                            <Info className="w-4 h-4 text-amber-600" />
                            Skipped Emails ({batchSummary.skippedEmails.length})
                          </h5>
                          <p className="text-[11px] text-amber-700 mt-1">
                            These accounts were not found in the user database. Register them first or ask them to sign up:
                          </p>
                          <div className="mt-2 max-h-32 overflow-y-auto text-[11px] font-mono text-amber-800 space-y-0.5">
                            {batchSummary.skippedEmails.map((e: string, i: number) => (
                              <div key={i}>• {e}</div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex justify-end pt-2">
                        <button
                          onClick={() => {
                            setShowBatchModal(false);
                            setBatchSummary(null);
                            setCsvContent('');
                            setParsedEmails([]);
                          }}
                          className="px-5 py-2 bg-indigo-600 text-white font-bold rounded-xl text-xs"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Target Course */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">Select Target Course</label>
                        <select
                          required
                          value={batchCourseId}
                          onChange={(e) => setBatchCourseId(e.target.value)}
                          className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                        >
                          <option value="">-- Select Course --</option>
                          {courses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title} {c.courseCode ? `[${c.courseCode}]` : ''} ({c.accessType})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* File Upload / Paste Emails */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-slate-700">Paste Emails or Upload .CSV</label>
                          <label className="cursor-pointer text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
                            <Upload className="w-3 h-3" />
                            <span>Upload File</span>
                            <input
                              type="file"
                              accept=".csv,.txt"
                              onChange={handleFileUpload}
                              className="hidden"
                            />
                          </label>
                        </div>

                        <textarea
                          rows={6}
                          value={csvContent}
                          onChange={(e) => handleCsvTextChange(e.target.value)}
                          placeholder="Paste student emails separated by newlines, commas, or semicolons:&#10;student1@test.com&#10;student2@test.com&#10;student3@test.com"
                          className="w-full text-xs font-mono p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>

                      {/* Parsed Emails Count Badge */}
                      <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                        <span className="text-slate-600 font-medium">Valid Unique Emails Detected:</span>
                        <span className="font-extrabold text-indigo-700 font-mono text-sm">
                          {parsedEmails.length}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setShowBatchModal(false)}
                          className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={batchSubmitting || parsedEmails.length === 0 || !batchCourseId}
                          onClick={handleExecuteBatchEnrollment}
                          className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md shadow-indigo-600/20 transition-all text-xs disabled:opacity-50"
                        >
                          {batchSubmitting ? 'Enrolling Students...' : `Enroll ${parsedEmails.length} Students`}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* --------------------------------------------------------------- */}
            {/* MODAL 3: REMOVE STUDENT CONFIRMATION PROMPT                      */}
            {/* --------------------------------------------------------------- */}
            {studentToRemove && (
              <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
                    <Trash2 className="w-6 h-6" />
                  </div>

                  <div className="text-center space-y-1.5">
                    <h3 className="font-extrabold text-slate-900 text-sm">Revoke Course Enrollment?</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Are you sure you want to remove{' '}
                      <span className="font-bold text-slate-800">{studentToRemove.studentName}</span> (
                      <span className="font-mono text-slate-700">{studentToRemove.studentEmail}</span>) from the course{' '}
                      <span className="font-bold text-slate-800">"{studentToRemove.courseTitle}"</span>?
                    </p>
                    <p className="text-[11px] text-rose-600 font-medium">
                      The student will immediately lose access to curriculum, videos, and quizzes for this course.
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-3 pt-3">
                    <button
                      type="button"
                      disabled={removeSubmitting}
                      onClick={() => setStudentToRemove(null)}
                      className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={removeSubmitting}
                      onClick={handleRevokeEnrollment}
                      className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-md shadow-rose-600/20 transition-all text-xs disabled:opacity-50"
                    >
                      {removeSubmitting ? 'Revoking...' : 'Yes, Revoke Enrollment'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* VIEW 3: ZOOM CLOUD RECORDING INTEGRATION                          */}
        {/* ================================================================= */}
        {activeTab === 'ZOOM' && (
          <AdminZoomSettings
            onNotify={(msg) => setBannerMsg(msg)}
          />
        )}
      </div>
    </AdminLayout>
  );
};
