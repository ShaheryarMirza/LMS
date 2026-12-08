import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { StudentLayout } from '../layouts/StudentLayout';
import {
  BookOpen,
  PlayCircle,
  FileText,
  HelpCircle,
  Clock,
  ShieldCheck,
  CheckCircle,
  Lock,
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  User,
  GraduationCap,
  Calendar,
  AlertCircle,
} from 'lucide-react';

interface Lesson {
  id: string;
  title: string;
  type: 'VIDEO' | 'DOCUMENT' | 'QUIZ';
  orderIndex: number;
  prerequisiteLessonId?: string | null;
  duration?: number | null;
}

interface Module {
  id: string;
  title: string;
  orderIndex: number;
  lessons: Lesson[];
}

interface CourseDetails {
  id: string;
  title: string;
  description?: string | null;
  accessType: string;
  status: string;
  isPublished: boolean;
  createdAt: string;
  instructor: {
    id: string;
    fullName: string;
    email: string;
    bio?: string | null;
  };
  modules: Module[];
}

interface StudentCourseDetailsProps {
  courseId: string;
}

export const StudentCourseDetails: React.FC<StudentCourseDetailsProps> = ({ courseId }) => {
  const [course, setCourse] = useState<CourseDetails | null>(null);
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(new Set());
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Accordion state: Set of open module IDs
  const [openModuleIds, setOpenModuleIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [courseRes, studentCoursesRes] = await Promise.all([
          api.get(`/courses/${courseId}`),
          api.get('/student/courses'),
        ]);

        const courseData = courseRes.data.data;
        setCourse(courseData);

        // Find this course in student enrolled courses to get access expiry & completed lessons
        const enrolledList = studentCoursesRes.data.data || [];
        const enrolledMatch = enrolledList.find((c: any) => c.id === courseId);

        if (enrolledMatch) {
          setExpiresAt(enrolledMatch.expiresAt);
          setDaysRemaining(enrolledMatch.daysRemaining);
        }

        // Open all module accordions by default
        if (courseData?.modules) {
          setOpenModuleIds(new Set(courseData.modules.map((m: Module) => m.id)));
        }
      } catch (err: any) {
        setErrorMsg(err.response?.data?.message || 'Failed to load course details');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [courseId]);

  const toggleModule = (moduleId: string) => {
    setOpenModuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) {
        next.delete(moduleId);
      } else {
        next.add(moduleId);
      }
      return next;
    });
  };

  // Find first lesson for "Continue Learning"
  const allLessons = useMemo(() => {
    if (!course) return [];
    return course.modules.flatMap((m) => m.lessons);
  }, [course]);

  const firstIncompleteOrNextLesson = useMemo(() => {
    if (allLessons.length === 0) return null;
    const firstIncomplete = allLessons.find((l) => !completedLessonIds.has(l.id));
    return firstIncomplete || allLessons[0];
  }, [allLessons, completedLessonIds]);

  if (loading) {
    return (
      <StudentLayout>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-slate-400">
          <p className="animate-pulse text-xs font-semibold">Loading course curriculum & instructor details...</p>
        </div>
      </StudentLayout>
    );
  }

  if (errorMsg || !course) {
    return (
      <StudentLayout>
        <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {errorMsg || 'Could not find the requested course curriculum. Please ensure you are enrolled.'}
          </p>
          <a
            href="/student/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-600/20"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Student Dashboard</span>
          </a>
        </div>
      </StudentLayout>
    );
  }

  return (
    <StudentLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <a href="/student/dashboard" className="hover:text-indigo-600 flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </a>
          <span>/</span>
          <span className="text-slate-800 font-bold truncate max-w-sm">{course.title}</span>
        </div>

        {/* Hero & Course Meta Section */}
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-8 text-white shadow-xl border border-slate-800 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 font-bold text-[10px] uppercase tracking-wider">
                Accredited Curriculum
              </span>
              {!expiresAt ? (
                <span className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 font-bold text-[10px] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Lifetime Access</span>
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-bold text-[10px] inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{daysRemaining ?? 0} days remaining</span>
                </span>
              )}
            </div>

            <span className="text-xs text-slate-400 font-medium">
              {course.modules.length} Modules • {allLessons.length} Total Lessons
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{course.title}</h1>
            <p className="text-slate-300 text-xs sm:text-sm max-w-3xl leading-relaxed">
              {course.description || 'Comprehensive curriculum with protected DRM lectures, quizzes, and course resources.'}
            </p>
          </div>

          {/* Action Row */}
          <div className="pt-2 flex flex-wrap items-center gap-4">
            {firstIncompleteOrNextLesson ? (
              <a
                href={`/student/courses/${course.id}/lessons/${firstIncompleteOrNextLesson.id}`}
                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 group"
              >
                <PlayCircle className="w-4 h-4 text-indigo-200 group-hover:scale-110 transition-transform" />
                <span>Continue Learning</span>
                <ChevronRight className="w-4 h-4 text-indigo-200" />
              </a>
            ) : (
              <span className="text-xs text-slate-400 font-medium">No lessons published in this course yet.</span>
            )}
          </div>
        </div>

        {/* 2-Column Layout: Instructor Profile & Curriculum Tree */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Left Column (1 col): Instructor Profile Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Course Educator</h3>
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-extrabold flex items-center justify-center text-base shrink-0">
                {course.instructor?.fullName?.charAt(0) || 'I'}
              </div>
              <div className="truncate">
                <h4 className="text-sm font-extrabold text-slate-900 truncate">
                  {course.instructor?.fullName || 'Academic Staff'}
                </h4>
                <p className="text-[11px] text-indigo-600 font-semibold truncate">
                  {course.instructor?.email}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
              {course.instructor?.bio ? (
                <p className="italic">"{course.instructor.bio}"</p>
              ) : (
                <p className="text-slate-400">Certified senior tax specialist and accredited course educator at VMAFINTAX.</p>
              )}
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-1.5 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span className="text-slate-400">Total Modules:</span>
                <span className="font-bold text-slate-800">{course.modules.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Lessons:</span>
                <span className="font-bold text-slate-800">{allLessons.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Access Mode:</span>
                <span className="font-bold text-indigo-700">Enrolled Cohort</span>
              </div>
            </div>
          </div>

          {/* Right Column (2 cols): Curriculum Accordion */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                <span>Curriculum Modules & Lessons</span>
              </h3>
              <span className="text-xs text-slate-500 font-medium">
                {allLessons.length} lessons in {course.modules.length} modules
              </span>
            </div>

            {course.modules.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-400 text-xs">
                No syllabus modules have been uploaded yet.
              </div>
            ) : (
              <div className="space-y-3">
                {course.modules.map((mod, modIndex) => {
                  const isOpen = openModuleIds.has(mod.id);

                  return (
                    <div
                      key={mod.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all"
                    >
                      {/* Module Header Toggle */}
                      <button
                        onClick={() => toggleModule(mod.id)}
                        className="w-full px-5 py-4 flex items-center justify-between bg-slate-50/60 hover:bg-slate-50 text-left transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {modIndex + 1}
                          </span>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900">{mod.title}</h4>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {mod.lessons.length} lessons
                            </span>
                          </div>
                        </div>

                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {/* Lessons List in Module */}
                      {isOpen && (
                        <div className="divide-y divide-slate-100 border-t border-slate-100">
                          {mod.lessons.length === 0 ? (
                            <div className="p-4 text-center text-[11px] text-slate-400">
                              No lessons in this module yet.
                            </div>
                          ) : (
                            mod.lessons.map((lesson) => {
                              const isCompleted = completedLessonIds.has(lesson.id);

                              return (
                                <a
                                  key={lesson.id}
                                  href={`/student/courses/${course.id}/lessons/${lesson.id}`}
                                  className="px-5 py-3.5 flex items-center justify-between hover:bg-indigo-50/40 transition-colors group text-xs"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    {/* Lesson Type Icon */}
                                    <div className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-indigo-100 text-slate-600 group-hover:text-indigo-600 flex items-center justify-center shrink-0 transition-colors">
                                      {lesson.type === 'VIDEO' ? (
                                        <PlayCircle className="w-4 h-4" />
                                      ) : lesson.type === 'QUIZ' ? (
                                        <HelpCircle className="w-4 h-4" />
                                      ) : (
                                        <FileText className="w-4 h-4" />
                                      )}
                                    </div>

                                    <div className="truncate">
                                      <p className="font-semibold text-slate-800 group-hover:text-indigo-600 transition-colors truncate">
                                        {lesson.title}
                                      </p>
                                      <span className="text-[10px] text-slate-400 uppercase font-medium">
                                        {lesson.type}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Right Status Badge */}
                                  <div className="flex items-center gap-2 shrink-0">
                                    {isCompleted ? (
                                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                                        <CheckCircle className="w-3 h-3 text-emerald-600" />
                                        <span>Completed</span>
                                      </span>
                                    ) : (
                                      <span className="px-2.5 py-1 rounded-xl bg-slate-100 group-hover:bg-indigo-600 text-slate-600 group-hover:text-white font-bold text-[10px] transition-colors inline-flex items-center gap-1">
                                        <span>Start</span>
                                        <ChevronRight className="w-3 h-3" />
                                      </span>
                                    )}
                                  </div>
                                </a>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </StudentLayout>
  );
};
export default StudentCourseDetails;
