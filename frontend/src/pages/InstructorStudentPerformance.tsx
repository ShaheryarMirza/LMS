import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { InstructorLayout } from '../layouts/InstructorLayout';
import {
  Users,
  Search,
  BookOpen,
  CheckCircle,
  Clock,
  AlertCircle,
  Award,
  BarChart3,
  TrendingUp,
  GraduationCap,
  ChevronDown,
  X,
  RefreshCw,
} from 'lucide-react';

interface CourseOption {
  id: string;
  title: string;
  description?: string;
  accessType?: 'FREE' | 'INVITE_ONLY';
  status?: string;
  isPublished: boolean;
}

interface QuizScore {
  attemptId: string;
  quizId: string;
  score: number;
  passed: boolean;
  completedAt: string;
}

interface EnrolledStudent {
  userId: string;
  fullName: string;
  email: string;
  enrolledAt: string;
  expiresAt: string | null;
  completedLessonsCount: number;
  totalLessonsCount: number;
  progressPercentage: number;
  lastActiveAt: string;
  quizScores: QuizScore[];
}

export const InstructorStudentPerformance: React.FC = () => {
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [roster, setRoster] = useState<EnrolledStudent[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 1. Fetch Instructor's Owned Courses
  useEffect(() => {
    setCoursesLoading(true);
    api.get('/courses')
      .then((res) => {
        const courseList: CourseOption[] = res.data.data || [];
        setCourses(courseList);
        if (courseList.length > 0) {
          setSelectedCourseId(courseList[0].id);
        }
      })
      .catch((err) => {
        console.error('Failed to fetch instructor courses:', err);
        setErrorMsg('Unable to load courses. Please refresh or check connection.');
      })
      .finally(() => setCoursesLoading(false));
  }, []);

  // 2. Fetch Course Roster when Course Selection Changes
  const fetchRoster = (courseId: string) => {
    if (!courseId) return;
    setRosterLoading(true);
    setErrorMsg(null);
    api.get(`/courses/${courseId}/roster`)
      .then((res) => {
        setRoster(res.data.data?.roster || []);
      })
      .catch((err) => {
        console.error('Failed to fetch course roster:', err);
        setErrorMsg(err.response?.data?.message || 'Failed to fetch student performance roster');
        setRoster([]);
      })
      .finally(() => setRosterLoading(false));
  };

  useEffect(() => {
    if (selectedCourseId) {
      fetchRoster(selectedCourseId);
    } else {
      setRoster([]);
    }
  }, [selectedCourseId]);

  // Selected Course details
  const selectedCourse = useMemo(() => {
    return courses.find((c) => c.id === selectedCourseId);
  }, [courses, selectedCourseId]);

  // Filtered Roster by Search Query
  const filteredRoster = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return roster;
    return roster.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
    );
  }, [roster, searchQuery]);

  // Aggregate Metrics Calculations
  const stats = useMemo(() => {
    const totalStudents = roster.length;
    if (totalStudents === 0) {
      return {
        totalStudents: 0,
        avgCompletion: 0,
        avgPassRate: 'N/A',
        completedCount: 0,
        inProgressCount: 0,
        needsAttentionCount: 0,
      };
    }

    const totalProgress = roster.reduce((sum, s) => sum + (s.progressPercentage || 0), 0);
    const avgCompletion = Math.round(totalProgress / totalStudents);

    // Quiz Pass Rate across all attempts
    const allQuizAttempts = roster.flatMap((s) => s.quizScores || []);
    let avgPassRate = 'N/A';
    if (allQuizAttempts.length > 0) {
      const passedCount = allQuizAttempts.filter((q) => q.passed).length;
      avgPassRate = `${Math.round((passedCount / allQuizAttempts.length) * 100)}%`;
    }

    const completedCount = roster.filter((s) => s.progressPercentage >= 100).length;
    const inProgressCount = roster.filter(
      (s) => s.progressPercentage > 0 && s.progressPercentage < 100
    ).length;
    const needsAttentionCount = roster.filter((s) => s.progressPercentage === 0).length;

    return {
      totalStudents,
      avgCompletion,
      avgPassRate,
      completedCount,
      inProgressCount,
      needsAttentionCount,
    };
  }, [roster]);

  return (
    <InstructorLayout activeView="ROSTER">
      <div className="space-y-6">
        {/* Global Error Banner */}
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs font-semibold text-rose-800 shadow-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
            <button
              onClick={() => setErrorMsg(null)}
              className="text-slate-500 hover:text-slate-800 underline font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Header Section */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
              <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg border border-indigo-100">
                <BarChart3 className="w-4 h-4" />
              </div>
              Student Performance & Analytics
            </h2>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Track student watch time, quiz results, and course completion rates across your assigned cohorts.
            </p>
          </div>

          {/* Course Selection Filter Dropdown & Refresh */}
          {courses.length > 0 && (
            <div className="flex items-center gap-3">
              <div className="relative min-w-[240px]">
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full appearance-none bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-xl px-4 py-2.5 pr-10 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer shadow-2xs"
                >
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title} ({course.accessType || 'FREE'})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <button
                onClick={() => fetchRoster(selectedCourseId)}
                disabled={rosterLoading}
                className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-xl border border-slate-200 shadow-2xs transition-all disabled:opacity-50"
                title="Refresh Roster Data"
              >
                <RefreshCw className={`w-4 h-4 ${rosterLoading ? 'animate-spin text-indigo-600' : ''}`} />
              </button>
            </div>
          )}
        </div>

        {/* Loading Course State */}
        {coursesLoading ? (
          <div className="bg-white p-16 rounded-2xl border border-slate-200 shadow-xs text-center">
            <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-xs font-semibold text-slate-500">Loading your course cohorts...</p>
          </div>
        ) : courses.length === 0 ? (
          /* Empty State 1: Instructor has no courses */
          <div className="bg-white p-16 rounded-2xl border border-slate-200 shadow-xs text-center max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3.5 border border-indigo-100">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-extrabold text-slate-900">No Courses Found</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              No courses found. Create a course first to start tracking student progress.
            </p>
            <div className="mt-5">
              <a
                href="/instructor/courses"
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/20 transition-all"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Go to Course Portfolio</span>
              </a>
            </div>
          </div>
        ) : rosterLoading ? (
          /* Loading Roster State */
          <div className="bg-white p-16 rounded-2xl border border-slate-200 shadow-xs text-center">
            <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-xs font-semibold text-slate-500">
              Analyzing student watch time and performance metrics for "{selectedCourse?.title}"...
            </p>
          </div>
        ) : roster.length === 0 ? (
          /* Empty State 2: Selected Course has 0 enrollments */
          <div className="bg-white p-16 rounded-2xl border border-slate-200 shadow-xs text-center max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3.5 border border-amber-100">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-extrabold text-slate-900">No Students Enrolled</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              No students enrolled in this course yet. Once students begin learning, their completion rates, watch progression, and quiz results will display here.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium border border-slate-200">
              <span>Course Status:</span>
              <strong className="text-slate-800">{selectedCourse?.status || 'ACTIVE'}</strong>
            </div>
          </div>
        ) : (
          /* Active Roster & Analytics Display */
          <div className="space-y-5">
            {/* 3 Compact Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Card 1: Total Enrolled */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Total Enrolled Students
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-900">{stats.totalStudents}</span>
                    <span className="text-xs font-medium text-slate-500">active learners</span>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-600 mt-1 block">
                    {stats.completedCount} completed course
                  </span>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              {/* Card 2: Average Completion */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Average Completion Rate
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-900">{stats.avgCompletion}%</span>
                    <span className="text-xs font-medium text-slate-500">progress average</span>
                  </div>
                  <div className="w-32 bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
                    <div
                      className="bg-indigo-600 h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${stats.avgCompletion}%` }}
                    ></div>
                  </div>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>

              {/* Card 3: Average Quiz Pass Rate */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Average Quiz Pass Rate
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-900">{stats.avgPassRate}</span>
                    <span className="text-xs font-medium text-slate-500">assessment mastery</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 mt-1 block">
                    Based on student attempts
                  </span>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
              <div className="relative flex-1 min-w-[280px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter student by name or email address..."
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

              <div className="text-xs text-slate-500 font-medium">
                Showing <strong className="text-slate-800">{filteredRoster.length}</strong> of{' '}
                <strong className="text-slate-800">{roster.length}</strong> students in cohort
              </div>
            </div>

            {/* Performance Roster Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              {filteredRoster.length === 0 ? (
                <div className="p-12 text-center text-slate-500 text-xs">
                  No students found matching "{searchQuery}".
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="px-6 py-3.5">Student</th>
                      <th className="px-6 py-3.5">Enrolled Date</th>
                      <th className="px-6 py-3.5">Video Progression</th>
                      <th className="px-6 py-3.5">Quiz Performance</th>
                      <th className="px-6 py-3.5 text-right">Overall Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredRoster.map((student) => {
                      // Quiz stats
                      const hasQuizzes = student.quizScores && student.quizScores.length > 0;
                      const highestScore = hasQuizzes
                        ? Math.max(...student.quizScores.map((q) => q.score))
                        : 0;
                      const hasPassedAny = hasQuizzes && student.quizScores.some((q) => q.passed);

                      // Status computation
                      const isCompleted = student.progressPercentage >= 100;
                      const isInProgress =
                        student.progressPercentage > 0 && student.progressPercentage < 100;
                      const isNeedsAttention = student.progressPercentage === 0;

                      return (
                        <tr key={student.userId} className="hover:bg-slate-50/50 transition-colors">
                          {/* 1. Student Name & Email */}
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-extrabold flex items-center justify-center text-xs shrink-0">
                                {student.fullName.charAt(0)}
                              </div>
                              <div>
                                <span className="block font-bold text-slate-900">{student.fullName}</span>
                                <span className="text-[11px] text-slate-500 font-mono">{student.email}</span>
                              </div>
                            </div>
                          </td>

                          {/* 2. Enrolled Date */}
                          <td className="px-6 py-4 text-slate-500">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {new Date(student.enrolledAt).toLocaleDateString(undefined, {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          </td>

                          {/* 3. Video Progression */}
                          <td className="px-6 py-4">
                            <div className="w-44 space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-slate-800">
                                  {student.progressPercentage}%
                                </span>
                                <span className="text-slate-400 font-medium">
                                  {student.completedLessonsCount} / {student.totalLessonsCount} lessons
                                </span>
                              </div>
                              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                <div
                                  className={`h-2 rounded-full transition-all duration-300 ${
                                    isCompleted
                                      ? 'bg-emerald-500'
                                      : isInProgress
                                      ? 'bg-indigo-600'
                                      : 'bg-slate-300'
                                  }`}
                                  style={{ width: `${student.progressPercentage}%` }}
                                ></div>
                              </div>
                            </div>
                          </td>

                          {/* 4. Quiz Performance */}
                          <td className="px-6 py-4">
                            {!hasQuizzes ? (
                              <span className="text-slate-400 text-xs italic">No attempts yet</span>
                            ) : hasPassedAny ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                                <CheckCircle className="w-3 h-3 text-emerald-600" />
                                Passed ({highestScore}%)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                                <X className="w-3 h-3 text-rose-600" />
                                Failed ({highestScore}%)
                              </span>
                            )}
                          </td>

                          {/* 5. Overall Status */}
                          <td className="px-6 py-4 text-right">
                            {isCompleted ? (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                Completed
                              </span>
                            ) : isInProgress ? (
                              <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                                In Progress
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                Needs Attention
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </InstructorLayout>
  );
};
