import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ProtectedPlayer } from '../components/player/ProtectedPlayer';
import { QuizRunner } from '../components/quizzes/QuizRunner';
import { ResourceList } from '../components/resources/ResourceList';
import { ForumSection } from '../components/forum/ForumSection';
import { CertificateView } from '../components/certificates/CertificateView';
import { StudentLayout } from '../layouts/StudentLayout';
import { useAuth } from '../context/AuthContext';
import { PlayCircle, HelpCircle, FileText, MessageSquare, ChevronDown, ArrowLeft, Lock, Award, Maximize2, Minimize2, Upload, Video } from 'lucide-react';

interface Lesson {
  id: string;
  title: string;
  type: 'VIDEO' | 'DOCUMENT' | 'QUIZ';
  orderIndex: number;
  prerequisiteLessonId?: string | null;
  quiz?: { id: string } | null;
  videoAsset?: { id: string } | null;
}

interface Module {
  id: string;
  title: string;
  orderIndex: number;
  lessons: Lesson[];
}

interface Course {
  id: string;
  title: string;
  modules: Module[];
}

interface StudentLessonViewerProps {
  courseId: string;
  lessonId: string;
}

export const StudentLessonViewer: React.FC<StudentLessonViewerProps> = ({ courseId, lessonId }) => {
  const { user } = useAuth();
  const isInstructor = user?.role === 'INSTRUCTOR' || user?.role === 'SUPER_ADMIN';

  const [course, setCourse] = useState<Course | null>(null);
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'CONTENT' | 'RESOURCES' | 'FORUM' | 'CERTIFICATE'>('CONTENT');
  const [theaterMode, setTheaterMode] = useState<boolean>(false);

  useEffect(() => {
    api.get(`/courses/${courseId}`)
      .then((res) => {
        const found = res.data.data;
        setCourse(found);

        if (found) {
          for (const m of found.modules) {
            const l = m.lessons.find((item: Lesson) => item.id === lessonId);
            if (l) {
              setCurrentLesson(l);
              break;
            }
          }
        }
      })
      .catch(() => {
        api.get('/courses').then((res) => {
          const found = (res.data.data || []).find((c: Course) => c.id === courseId);
          setCourse(found || null);
          if (found) {
            for (const m of found.modules) {
              const l = m.lessons.find((item: Lesson) => item.id === lessonId);
              if (l) {
                setCurrentLesson(l);
                break;
              }
            }
          }
        });
      })
      .finally(() => setLoading(false));
  }, [courseId, lessonId]);

  if (loading) {
    return (
      <StudentLayout>
        <div className="min-h-[70vh] flex items-center justify-center">
          <p className="text-slate-500 font-medium animate-pulse">Loading curriculum viewer...</p>
        </div>
      </StudentLayout>
    );
  }

  return (
    <StudentLayout>
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        {/* Top Control Bar */}
        <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between sticky top-16 z-30 shadow-xs">
          <div className="flex items-center gap-3">
            <a
              href={isInstructor ? `/instructor/courses/${courseId}` : '/student/dashboard'}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-all flex items-center gap-1 text-xs font-semibold"
              title={isInstructor ? 'Back to Course Studio' : 'Back to Dashboard'}
            >
              <ArrowLeft className="w-5 h-5" />
              {isInstructor && <span className="hidden sm:inline">Studio</span>}
            </a>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 block">{course?.title}</span>
              <h1 className="text-base font-bold text-slate-900 line-clamp-1">{currentLesson?.title || 'Lesson Content'}</h1>
            </div>
          </div>

          {/* Workspace Navigation Tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setActiveTab('CONTENT')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'CONTENT' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Lecture</span>
            </button>
            <button
              onClick={() => setActiveTab('RESOURCES')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'RESOURCES' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Resources</span>
            </button>
            <button
              onClick={() => setActiveTab('FORUM')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'FORUM' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Forum</span>
            </button>
            <button
              onClick={() => setActiveTab('CERTIFICATE')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'CERTIFICATE' ? 'bg-white text-amber-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Certificate</span>
            </button>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className={`flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 ${
          theaterMode ? 'space-y-6' : 'grid grid-cols-1 lg:grid-cols-4 gap-6'
        }`}>
          {/* Left Sidebar Curriculum Tree (Hidden from side if theaterMode active, rendered below instead) */}
          {!theaterMode && (
            <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 h-fit max-h-[80vh] overflow-y-auto shadow-xs">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2">Course Curriculum</h2>

              <div className="space-y-3">
                {course?.modules.map((module, mIdx) => (
                  <div key={module.id} className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 px-2 py-1 bg-slate-50 rounded-lg">
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      <span>Module {mIdx + 1}: {module.title}</span>
                    </div>

                    <div className="pl-3 space-y-1 border-l-2 border-slate-100 ml-3">
                      {module.lessons.map((lesson) => {
                        const isSelected = lesson.id === lessonId;
                        const hasPrereq = Boolean(lesson.prerequisiteLessonId);

                        return (
                          <a
                            key={lesson.id}
                            href={`/student/courses/${courseId}/lessons/${lesson.id}`}
                            className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-all flex items-center justify-between ${
                              isSelected
                                ? 'bg-indigo-600 text-white font-bold shadow-xs'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              {lesson.type === 'VIDEO' ? (
                                <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                              ) : lesson.type === 'QUIZ' ? (
                                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="truncate">{lesson.title}</span>
                            </div>
                            {hasPrereq && (
                              <Lock className={`w-3 h-3 shrink-0 ${isSelected ? 'text-indigo-200' : 'text-slate-400'}`} />
                            )}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Main Workspace Player / Assessment Area */}
          <div className={theaterMode ? 'w-full space-y-6' : 'lg:col-span-3 space-y-6'}>
            {activeTab === 'CERTIFICATE' && (
              <CertificateView courseId={courseId} />
            )}

            {activeTab === 'CONTENT' && (
              <div className="space-y-6">
                {currentLesson?.type === 'QUIZ' ? (
                  currentLesson.quiz?.id ? (
                    <QuizRunner quizId={currentLesson.quiz.id} />
                  ) : (
                    <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-slate-500 shadow-xs">
                      Quiz details not attached yet for this lesson.
                    </div>
                  )
                ) : currentLesson?.videoAsset?.id ? (
                  <ProtectedPlayer
                    videoAssetId={currentLesson.videoAsset.id}
                    lessonId={lessonId}
                    isTheaterMode={theaterMode}
                    onToggleTheater={() => setTheaterMode(!theaterMode)}
                  />
                ) : (
                  <div className="p-8 sm:p-12 bg-white rounded-3xl border border-slate-200 text-center space-y-4 shadow-sm">
                    <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                      <Video className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-extrabold text-slate-800 text-base">No DRM video stream attached to this lesson yet</p>
                      <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                        {isInstructor
                          ? 'This live session archive was created in your curriculum. You can upload or transcode the lecture video in Course Studio to make it streamable for students.'
                          : 'This lesson does not have a video stream attached yet. Check back once your instructor uploads the lecture recording.'}
                      </p>
                    </div>
                    {isInstructor && (
                      <div className="pt-2">
                        <a
                          href={`/instructor/courses/${courseId}`}
                          className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-600/20"
                        >
                          <Upload className="w-4 h-4" />
                          <span>Open Course Studio to Upload Video</span>
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'RESOURCES' && <ResourceList lessonId={lessonId} />}

            {activeTab === 'FORUM' && <ForumSection courseId={courseId} />}

            {/* Curriculum Accordion when in Theater Mode */}
            {theaterMode && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Course Curriculum Navigator</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {course?.modules.map((module, mIdx) => (
                    <div key={module.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                      <div className="text-xs font-bold text-slate-800">
                        Module {mIdx + 1}: {module.title}
                      </div>
                      <div className="space-y-1">
                        {module.lessons.map((l) => (
                          <a
                            key={l.id}
                            href={`/student/courses/${courseId}/lessons/${l.id}`}
                            className={`block p-2 rounded-lg text-xs font-medium transition-all ${
                              l.id === lessonId ? 'bg-indigo-600 text-white' : 'text-slate-700 hover:bg-slate-200/60'
                            }`}
                          >
                            {l.title}
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </StudentLayout>
  );
};

