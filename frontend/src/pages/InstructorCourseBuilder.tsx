import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { InstructorLayout } from '../layouts/InstructorLayout';
import { QuizBuilder } from '../components/quizzes/QuizBuilder';
import { AnalyticsDashboard } from '../components/analytics/AnalyticsDashboard';
import { ProtectedPlayer } from '../components/player/ProtectedPlayer';
import {
  Plus,
  Video,
  HelpCircle,
  FileText,
  ChevronRight,
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  Loader2,
  BarChart2,
  Lock,
  Play,
  Trash2,
  MessageSquare,
  Pin,
  Upload,
  Download,
  X,
  Settings,
  Edit3,
} from 'lucide-react';

interface Lesson {
  id: string;
  title: string;
  type: 'VIDEO' | 'DOCUMENT' | 'QUIZ';
  orderIndex: number;
  prerequisiteLessonId?: string | null;
  videoAsset?: { id: string; status: string; hlsManifestUrl?: string } | null;
}

interface Module {
  id: string;
  title: string;
  orderIndex: number;
  lessons: Lesson[];
}

interface Course {
  id: string;
  courseCode?: string | null;
  title: string;
  description?: string;
  accessType?: 'FREE' | 'INVITE_ONLY';
  status?: 'DRAFT' | 'UNDER_REVIEW' | 'PUBLISHED' | 'ARCHIVED';
  isPublished: boolean;
  modules: Module[];
}

interface RosterStudent {
  userId: string;
  fullName: string;
  email: string;
  enrolledAt: string;
  completedLessonsCount: number;
  totalLessonsCount: number;
  progressPercentage: number;
  lastActiveAt: string;
  quizScores: Array<{ quizId: string; score: number; passed: boolean }>;
}

interface ResourceItem {
  id: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  createdAt: string;
}

interface ThreadItem {
  id: string;
  title: string;
  content: string;
  isPinned?: boolean;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    role: string;
  };
  replyCount: number;
}

interface ThreadDetailReply {
  id: string;
  content: string;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    role: string;
  };
}

interface ThreadDetail {
  id: string;
  title: string;
  content: string;
  isPinned?: boolean;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    role: string;
  };
  replies: ThreadDetailReply[];
}

export const InstructorCourseBuilder: React.FC<{ courseId: string }> = ({ courseId }) => {
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'CURRICULUM' | 'FORUM' | 'ROSTER' | 'ANALYTICS'>('CURRICULUM');

  // Roster State
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);

  // Module Modal
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [moduleTitle, setModuleTitle] = useState('');
  const [editingModule, setEditingModule] = useState<{ id: string; title: string } | null>(null);
  const [editModuleTitle, setEditModuleTitle] = useState('');

  // Lesson Modal
  const [showLessonModal, setShowLessonModal] = useState(false);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonType, setLessonType] = useState<'VIDEO' | 'DOCUMENT' | 'QUIZ'>('VIDEO');
  const [prerequisiteLessonId, setPrerequisiteLessonId] = useState<string | null>(null);
  const [editingLesson, setEditingLesson] = useState<{
    id: string;
    title: string;
    type: 'VIDEO' | 'DOCUMENT' | 'QUIZ';
    prerequisiteLessonId?: string | null;
  } | null>(null);
  const [editLessonTitle, setEditLessonTitle] = useState('');
  const [editLessonType, setEditLessonType] = useState<'VIDEO' | 'DOCUMENT' | 'QUIZ'>('VIDEO');
  const [editPrereqId, setEditPrereqId] = useState<string | null>(null);

  // Video Upload & Preview Modal
  const [videoLessonId, setVideoLessonId] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<'IDLE' | 'UPLOADING' | 'PROCESSING' | 'READY' | 'FAILED'>('IDLE');
  const [previewVideoAssetId, setPreviewVideoAssetId] = useState<string | null>(null);

  // Quiz Builder Modal
  const [quizLessonId, setQuizLessonId] = useState<string | null>(null);

  // Resources Drawer / Modal State (Task 2B)
  const [resourceLesson, setResourceLesson] = useState<{ id: string; title: string } | null>(null);
  const [resourcesList, setResourcesList] = useState<ResourceItem[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [showAttachResourceModal, setShowAttachResourceModal] = useState(false);
  const [resourceFile, setResourceFile] = useState<File | null>(null);
  const [resourceSubmitting, setResourceSubmitting] = useState(false);

  // Forum Threads State (Task 2C)
  const [forumThreads, setForumThreads] = useState<ThreadItem[]>([]);
  const [forumLoading, setForumLoading] = useState(false);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [threadDetail, setThreadDetail] = useState<ThreadDetail | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [showNewThreadModal, setShowNewThreadModal] = useState(false);
  const [newThreadTitle, setNewThreadTitle] = useState('');
  const [newThreadContent, setNewThreadContent] = useState('');
  const [threadSubmitting, setThreadSubmitting] = useState(false);

  // Course Settings / Zoom Code Modal
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [editCourseCode, setEditCourseCode] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [publishingStatus, setPublishingStatus] = useState(false);

  const fetchCourseDetails = () => {
    setLoading(true);
    api.get(`/courses/${courseId}`)
      .then((res) => setCourse(res.data.data || null))
      .catch(() => {
        api.get('/courses').then((r) => {
          const found = (r.data.data || []).find((c: Course) => c.id === courseId);
          setCourse(found || null);
        });
      })
      .finally(() => setLoading(false));
  };

  const fetchRoster = () => {
    setRosterLoading(true);
    api.get(`/courses/${courseId}/roster`)
      .then((res) => setRoster(res.data.data?.roster || []))
      .catch((err) => console.error(err))
      .finally(() => setRosterLoading(false));
  };

  const fetchLessonResources = async (lessonId: string) => {
    setResourcesLoading(true);
    try {
      const res = await api.get(`/lessons/${lessonId}/resources`);
      setResourcesList(res.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setResourcesLoading(false);
    }
  };

  const fetchForumThreads = async () => {
    setForumLoading(true);
    try {
      const res = await api.get(`/courses/${courseId}/forum/threads`);
      setForumThreads(res.data.data?.threads || []);
    } catch (err) {
      console.error(err);
    } finally {
      setForumLoading(false);
    }
  };

  const fetchThreadDetail = async (threadId: string) => {
    try {
      const res = await api.get(`/forum/threads/${threadId}`);
      setThreadDetail(res.data.data || null);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchCourseDetails();
  }, [courseId]);

  useEffect(() => {
    if (activeTab === 'ROSTER') fetchRoster();
    if (activeTab === 'FORUM') fetchForumThreads();
  }, [activeTab, courseId]);

  // Transcode Live Polling
  useEffect(() => {
    if (uploadStatus !== 'PROCESSING' || !videoLessonId) return;

    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/courses/${courseId}`);
        const c: Course = res.data.data;
        const allL = c?.modules.flatMap((m) => m.lessons) || [];
        const currentL = allL.find((l) => l.id === videoLessonId);
        if (currentL?.videoAsset?.status === 'READY') {
          setUploadStatus('READY');
          clearInterval(interval);
          fetchCourseDetails();
        } else if (currentL?.videoAsset?.status === 'FAILED') {
          setUploadStatus('FAILED');
          clearInterval(interval);
          fetchCourseDetails();
        }
      } catch (err) {
        console.error(err);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [uploadStatus, videoLessonId, courseId]);

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moduleTitle) return;

    try {
      const orderIndex = course?.modules.length || 0;
      await api.post(`/courses/${courseId}/modules`, {
        title: moduleTitle,
        orderIndex,
      });
      setModuleTitle('');
      setShowModuleModal(false);
      fetchCourseDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to add module.');
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModuleId || !lessonTitle) return;

    try {
      const targetModule = course?.modules.find((m) => m.id === activeModuleId);
      const orderIndex = targetModule?.lessons.length || 0;

      await api.post(`/modules/${activeModuleId}/lessons`, {
        title: lessonTitle,
        type: lessonType,
        orderIndex,
        prerequisiteLessonId: prerequisiteLessonId || null,
      });
      setLessonTitle('');
      setPrerequisiteLessonId(null);
      setShowLessonModal(false);
      fetchCourseDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to add lesson.');
    }
  };

  const handleUpdateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingModule || !editModuleTitle.trim()) return;
    try {
      await api.patch(`/modules/${editingModule.id}`, { title: editModuleTitle.trim() });
      setEditingModule(null);
      fetchCourseDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update module.');
    }
  };

  const handleDeleteModule = async (modId: string, modTitle: string) => {
    if (!confirm(`Are you sure you want to delete module "${modTitle}" and all its lessons?`)) return;
    try {
      await api.delete(`/modules/${modId}`);
      fetchCourseDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete module.');
    }
  };

  const handleUpdateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson || !editLessonTitle.trim()) return;
    try {
      await api.patch(`/lessons/${editingLesson.id}`, {
        title: editLessonTitle.trim(),
        type: editLessonType,
        prerequisiteLessonId: editPrereqId || null,
      });
      setEditingLesson(null);
      fetchCourseDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update lesson.');
    }
  };

  const handleDeleteLesson = async (lId: string, lTitle: string) => {
    if (!confirm(`Are you sure you want to delete lesson "${lTitle}"?`)) return;
    try {
      await api.delete(`/lessons/${lId}`);
      fetchCourseDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete lesson.');
    }
  };

  const handleVideoUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoLessonId || !videoFile) return;

    setUploadStatus('UPLOADING');
    const formData = new FormData();
    formData.append('video', videoFile);

    try {
      await api.post(`/lessons/${videoLessonId}/videos/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadStatus('PROCESSING');
    } catch (err: any) {
      setUploadStatus('FAILED');
    }
  };

  const handleUploadResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resourceLesson || !resourceFile) return;

    setResourceSubmitting(true);
    const formData = new FormData();
    formData.append('file', resourceFile);

    try {
      await api.post(`/lessons/${resourceLesson.id}/resources`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResourceFile(null);
      setShowAttachResourceModal(false);
      fetchLessonResources(resourceLesson.id);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to upload resource file');
    } finally {
      setResourceSubmitting(false);
    }
  };

  const handleDeleteResource = async (resourceId: string) => {
    if (!confirm('Are you sure you want to delete this resource file?')) return;
    try {
      await api.delete(`/resources/${resourceId}`);
      if (resourceLesson) fetchLessonResources(resourceLesson.id);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete resource');
    }
  };

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newThreadTitle || !newThreadContent) return;

    setThreadSubmitting(true);
    try {
      await api.post(`/courses/${courseId}/forum/threads`, {
        title: newThreadTitle,
        content: newThreadContent,
      });
      setNewThreadTitle('');
      setNewThreadContent('');
      setShowNewThreadModal(false);
      fetchForumThreads();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create discussion thread');
    } finally {
      setThreadSubmitting(false);
    }
  };

  const handleCreateReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThreadId || !replyContent) return;

    setReplySubmitting(true);
    try {
      await api.post(`/forum/threads/${selectedThreadId}/replies`, {
        content: replyContent,
      });
      setReplyContent('');
      fetchThreadDetail(selectedThreadId);
      fetchForumThreads();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to post reply');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleTogglePin = async (threadId: string) => {
    try {
      await api.patch(`/forum/threads/${threadId}/pin`);
      fetchForumThreads();
      if (selectedThreadId === threadId) fetchThreadDetail(threadId);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to pin thread');
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    if (!confirm('Are you sure you want to delete this thread?')) return;
    try {
      await api.delete(`/forum/threads/${threadId}`);
      if (selectedThreadId === threadId) {
        setSelectedThreadId(null);
        setThreadDetail(null);
      }
      fetchForumThreads();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete thread');
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    if (!confirm('Are you sure you want to delete this reply?')) return;
    try {
      await api.delete(`/forum/replies/${replyId}`);
      if (selectedThreadId) fetchThreadDetail(selectedThreadId);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete reply');
    }
  };

  const handleRevokeStudent = async (userId: string) => {
    if (!confirm('Are you sure you want to revoke course access for this student?')) return;
    try {
      await api.delete(`/courses/${courseId}/enrollments/${userId}`);
      fetchRoster();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to revoke enrollment');
    }
  };

  const handlePublishToggle = async () => {
    if (!course) return;
    const newStatus = course.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    setPublishingStatus(true);
    try {
      const res = await api.patch(`/courses/${courseId}/status`, { status: newStatus });
      const updated = res.data?.data;
      if (updated) {
        setCourse((prev) => (prev ? { ...prev, status: updated.status, isPublished: updated.isPublished } : null));
      } else {
        setCourse((prev) => (prev ? { ...prev, status: newStatus, isPublished: newStatus === 'PUBLISHED' } : null));
      }
      fetchCourseDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update course status');
    } finally {
      setPublishingStatus(false);
    }
  };

  const handleSaveCourseSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await api.patch(`/courses/${courseId}`, {
        courseCode: editCourseCode.trim() || null,
      });
      setShowSettingsModal(false);
      fetchCourseDetails();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update course code / settings');
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading) {
    return (
      <InstructorLayout activeView="COURSES">
        <div className="p-12 text-center text-slate-500 animate-pulse font-medium">Loading course studio...</div>
      </InstructorLayout>
    );
  }

  const allPreviousLessons = course?.modules.flatMap((m) => m.lessons) || [];

  return (
    <InstructorLayout activeView="COURSES">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Course Header Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between bg-white p-6 rounded-2xl border border-slate-200 shadow-xs gap-4">
          <div className="flex items-center gap-4">
            <a href="/instructor/courses" className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 transition-all text-slate-600">
              <ArrowLeft className="w-5 h-5" />
            </a>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Course Studio</span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                  course?.status === 'PUBLISHED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                }`}>
                  {course?.status || 'DRAFT'}
                </span>
                {course?.courseCode ? (
                  <button
                    onClick={() => {
                      setEditCourseCode(course.courseCode || '');
                      setShowSettingsModal(true);
                    }}
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-all flex items-center gap-1"
                    title="Click to edit Zoom Identifier"
                  >
                    <span>Zoom Code: [{course.courseCode}]</span>
                    <span className="text-[9px] underline opacity-75">Edit</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setEditCourseCode('');
                      setShowSettingsModal(true);
                    }}
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 transition-all"
                  >
                    + Assign Zoom Code
                  </button>
                )}
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">{course?.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {course && (
              <a
                href={
                  course.modules?.flatMap((m) => m.lessons)?.[0]?.id
                    ? `/student/courses/${course.id}/lessons/${course.modules.flatMap((m) => m.lessons)[0].id}`
                    : `/student/courses/${course.id}`
                }
                className="px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-all bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 cursor-pointer"
                title="Watch lectures as an instructor in student workspace view"
              >
                <Play className="w-3.5 h-3.5 fill-white text-white" />
                <span>Watch Lectures</span>
              </a>
            )}

            <button
              onClick={() => {
                setEditCourseCode(course?.courseCode || '');
                setShowSettingsModal(true);
              }}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-200 transition-all"
              title="Course & Zoom Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              onClick={handlePublishToggle}
              disabled={publishingStatus}
              className={`px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-all disabled:opacity-50 ${
                course?.status === 'PUBLISHED'
                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
              }`}
            >
              {publishingStatus
                ? 'Updating...'
                : course?.status === 'PUBLISHED'
                ? 'Unpublish to Draft'
                : 'Publish Course'}
            </button>

            {/* Navigation Tabs */}
            <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold border border-slate-200">
              <button
                onClick={() => setActiveTab('CURRICULUM')}
                className={`px-4 py-2 rounded-lg transition-all ${activeTab === 'CURRICULUM' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Curriculum Builder
              </button>
              <button
                onClick={() => setActiveTab('FORUM')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 ${activeTab === 'FORUM' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Course Forum</span>
              </button>
              <button
                onClick={() => setActiveTab('ROSTER')}
                className={`px-4 py-2 rounded-lg transition-all ${activeTab === 'ROSTER' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Cohort Roster
              </button>
              <button
                onClick={() => setActiveTab('ANALYTICS')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 ${activeTab === 'ANALYTICS' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
              >
                <BarChart2 className="w-4 h-4" />
                <span>Analytics</span>
              </button>
            </div>
          </div>
        </div>

        {activeTab === 'ANALYTICS' && <AnalyticsDashboard courseId={courseId} />}

        {/* ------------------------------------------------------------------ */}
        {/* TAB: COURSE FORUM & DISCUSSIONS (Task 2C)                         */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'FORUM' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Thread List */}
            <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">Discussion Threads</h3>
                <button
                  onClick={() => setShowNewThreadModal(true)}
                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs transition-all flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Topic</span>
                </button>
              </div>

              {forumLoading ? (
                <div className="p-8 text-center text-slate-400 text-xs animate-pulse">Loading discussion threads...</div>
              ) : forumThreads.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs">No discussion threads created yet.</div>
              ) : (
                <div className="space-y-2">
                  {forumThreads.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => {
                        setSelectedThreadId(t.id);
                        fetchThreadDetail(t.id);
                      }}
                      className={`p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                        selectedThreadId === t.id
                          ? 'border-indigo-600 bg-indigo-50/50 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 line-clamp-1 flex items-center gap-1.5">
                          {t.isPinned && <Pin className="w-3.5 h-3.5 text-indigo-600 fill-indigo-600 shrink-0" />}
                          <span>{t.title}</span>
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePin(t.id);
                          }}
                          className={`p-1 rounded hover:bg-slate-100 ${t.isPinned ? 'text-indigo-600' : 'text-slate-400'}`}
                          title={t.isPinned ? 'Unpin Thread' : 'Pin Thread'}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-slate-500 text-[11px] line-clamp-2 mt-1">{t.content}</p>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                        <span>{t.author.fullName} ({t.author.role})</span>
                        <span>{t.replyCount} Replies</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Selected Thread Detail & Reply Form */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
              {!selectedThreadId || !threadDetail ? (
                <div className="p-12 text-center text-slate-400 text-xs">
                  Select a discussion thread from the left sidebar to view messages, post responses, or manage pins.
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Thread Header */}
                  <div className="border-b border-slate-100 pb-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {threadDetail.isPinned && (
                          <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 border border-indigo-200 text-[10px] font-bold rounded-full flex items-center gap-1">
                            <Pin className="w-3 h-3 fill-indigo-600" /> Pinned Helpful Q&A
                          </span>
                        )}
                        <span className="text-xs text-slate-500">Posted by {threadDetail.author.fullName}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleTogglePin(threadDetail.id)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1"
                        >
                          <Pin className="w-3.5 h-3.5 text-indigo-600" />
                          <span>{threadDetail.isPinned ? 'Unpin Thread' : 'Pin Thread'}</span>
                        </button>
                        <button
                          onClick={() => handleDeleteThread(threadDetail.id)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Thread"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <h2 className="text-xl font-bold text-slate-900">{threadDetail.title}</h2>
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-sm text-slate-800 whitespace-pre-wrap">
                      {threadDetail.content}
                    </div>
                  </div>

                  {/* Replies List */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Replies ({threadDetail.replies.length})
                    </h3>

                    {threadDetail.replies.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No responses posted yet for this discussion topic.</p>
                    ) : (
                      <div className="space-y-3">
                        {threadDetail.replies.map((reply) => {
                          const isInstructorReply = reply.author.role === 'INSTRUCTOR' || reply.author.role === 'ADMIN' || reply.author.role === 'SUPER_ADMIN';

                          return (
                            <div
                              key={reply.id}
                              className={`p-4 rounded-xl border space-y-2 text-xs ${
                                isInstructorReply
                                  ? 'bg-indigo-50/40 border-indigo-200'
                                  : 'bg-white border-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900">{reply.author.fullName}</span>
                                  {isInstructorReply && (
                                    <span className="px-2 py-0.5 bg-indigo-600 text-white text-[10px] font-extrabold rounded-full uppercase tracking-wider">
                                      Instructor Answer
                                    </span>
                                  )}
                                  <span className="text-slate-400 text-[10px]">
                                    {new Date(reply.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>

                                <button
                                  onClick={() => handleDeleteReply(reply.id)}
                                  className="text-slate-400 hover:text-rose-600 p-1"
                                  title="Delete Reply"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <p className="text-slate-800 text-sm leading-relaxed whitespace-pre-wrap">{reply.content}</p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Reply Form */}
                  <form onSubmit={handleCreateReply} className="space-y-3 pt-4 border-t border-slate-100">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                      Post Instructor Answer / Response
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Type your authoritative answer or guidance..."
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={replySubmitting || !replyContent}
                        className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all disabled:opacity-50"
                      >
                        {replySubmitting ? 'Posting Response...' : 'Post Instructor Response'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* TAB: COHORT ROSTER                                                */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'ROSTER' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Enrolled Students Cohort Roster ({roster.length})
              </h2>
              <button onClick={fetchRoster} className="px-3 py-1 bg-indigo-600 text-white text-xs font-bold rounded-lg">
                Refresh Roster
              </button>
            </div>

            {rosterLoading ? (
              <div className="p-8 text-center text-slate-400 text-xs animate-pulse">Loading course roster...</div>
            ) : roster.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">No students currently enrolled in this course.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 uppercase tracking-wider">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Progress %</th>
                      <th className="py-3 px-4">Completed Lessons</th>
                      <th className="py-3 px-4">Last Active</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {roster.map((s) => (
                      <tr key={s.userId} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900">{s.fullName}</p>
                          <p className="text-slate-500 text-[11px]">{s.email}</p>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-indigo-600">{s.progressPercentage}%</span>
                            <div className="w-24 bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div className="bg-indigo-600 h-full rounded-full" style={{ width: `${s.progressPercentage}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 font-medium">
                          {s.completedLessonsCount} / {s.totalLessonsCount}
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {new Date(s.lastActiveAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleRevokeStudent(s.userId)}
                            className="px-2.5 py-1 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-lg text-[10px] font-bold"
                          >
                            Revoke Access
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* TAB: CURRICULUM TREE BUILDER                                      */}
        {/* ------------------------------------------------------------------ */}
        {activeTab === 'CURRICULUM' && (
          <div className="space-y-6">
            <div className="flex justify-end">
              <button
                onClick={() => setShowModuleModal(true)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Add Module</span>
              </button>
            </div>

            {course?.modules.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 space-y-3">
                <p className="font-semibold text-slate-700">No modules added to this course yet.</p>
                <button
                  onClick={() => setShowModuleModal(true)}
                  className="px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg"
                >
                  Add First Module
                </button>
              </div>
            ) : (
              course?.modules.map((mod, mIdx) => (
                <div key={mod.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="bg-slate-50 p-4 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center">
                        {mIdx + 1}
                      </span>
                      <h3 className="font-bold text-slate-900 text-base">{mod.title}</h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingModule({ id: mod.id, title: mod.title });
                          setEditModuleTitle(mod.title);
                        }}
                        className="p-1.5 bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg text-xs transition-all"
                        title="Edit Module Title"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeleteModule(mod.id, mod.title)}
                        className="p-1.5 bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-200 rounded-lg text-xs transition-all"
                        title="Delete Module"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => {
                          setActiveModuleId(mod.id);
                          setShowLessonModal(true);
                        }}
                        className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Lesson</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-4 divide-y divide-slate-100">
                    {mod.lessons.length === 0 ? (
                      <p className="text-xs text-slate-400 italic p-2">No lessons in this module.</p>
                    ) : (
                      mod.lessons.map((lesson) => (
                        <div key={lesson.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                              {lesson.type === 'VIDEO' ? (
                                <Video className="w-4 h-4" />
                              ) : lesson.type === 'QUIZ' ? (
                                <HelpCircle className="w-4 h-4" />
                              ) : (
                                <FileText className="w-4 h-4" />
                              )}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                                <span>{lesson.title}</span>
                                {lesson.prerequisiteLessonId && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded font-bold">
                                    <Lock className="w-3 h-3" /> Prerequisite Set
                                  </span>
                                )}
                              </p>
                              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{lesson.type}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Lesson Resources Button (Task 2B) */}
                            <button
                              onClick={() => {
                                setResourceLesson({ id: lesson.id, title: lesson.title });
                                fetchLessonResources(lesson.id);
                              }}
                              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-all flex items-center gap-1.5"
                            >
                              <FileText className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Resources</span>
                            </button>

                            {lesson.type === 'VIDEO' && (
                              <>
                                <button
                                  onClick={() => {
                                    setVideoLessonId(lesson.id);
                                    setUploadStatus('IDLE');
                                  }}
                                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs rounded-lg transition-all flex items-center gap-1.5"
                                  title="Upload & Transcode Video for this lesson"
                                >
                                  <Video className="w-3.5 h-3.5" />
                                  <span>{lesson.videoAsset ? 'Replace Video' : 'Upload Video'}</span>
                                </button>

                                {lesson.videoAsset?.id && lesson.videoAsset.status === 'READY' ? (
                                  <>
                                    <a
                                      href={`/student/courses/${course?.id}/lessons/${lesson.id}`}
                                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center gap-1 transition-all shadow-xs"
                                      title="Watch full lecture in student workspace view"
                                    >
                                      <Play className="w-3.5 h-3.5 fill-white text-white" />
                                      <span>Watch Lecture</span>
                                    </a>
                                    <button
                                      onClick={() => setPreviewVideoAssetId(lesson.videoAsset!.id)}
                                      className="px-2.5 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-xs rounded-lg flex items-center gap-1"
                                      title="Quick DRM Modal Preview"
                                    >
                                      <span>Modal Preview</span>
                                    </button>
                                  </>
                                ) : (
                                  <span className="px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-[10px] font-bold">
                                    No Video Attached
                                  </span>
                                )}
                              </>
                            )}

                            {lesson.type === 'QUIZ' && (
                              <>
                                <button
                                  onClick={() => setQuizLessonId(lesson.id)}
                                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs rounded-lg transition-all flex items-center gap-1.5"
                                >
                                  <HelpCircle className="w-3.5 h-3.5" />
                                  <span>Assessment Studio</span>
                                </button>
                                <a
                                  href={`/student/courses/${course?.id}/lessons/${lesson.id}`}
                                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-all"
                                  title="Preview & test quiz as a student"
                                >
                                  <span>Test Quiz</span>
                                </a>
                              </>
                            )}

                            {/* Edit Lesson Button */}
                            <button
                              onClick={() => {
                                setEditingLesson({
                                  id: lesson.id,
                                  title: lesson.title,
                                  type: lesson.type,
                                  prerequisiteLessonId: lesson.prerequisiteLessonId,
                                });
                                setEditLessonTitle(lesson.title);
                                setEditLessonType(lesson.type);
                                setEditPrereqId(lesson.prerequisiteLessonId || null);
                              }}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 rounded-lg transition-all"
                              title="Edit Lesson Title & Type"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete Lesson Button */}
                            <button
                              onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-lg transition-all"
                              title="Delete Lesson"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* MODAL: LESSON RESOURCE & FILE SHARING MANAGEMENT (Task 2B)         */}
        {/* ------------------------------------------------------------------ */}
        {resourceLesson && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-2xl space-y-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Lesson File Sharing</span>
                  <h3 className="text-lg font-bold text-slate-900">{resourceLesson.title}</h3>
                </div>
                <button onClick={() => setResourceLesson(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex justify-between items-center">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Attached Resources ({resourcesList.length})
                </h4>
                <button
                  onClick={() => setShowAttachResourceModal(true)}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Attach Resource</span>
                </button>
              </div>

              {resourcesLoading ? (
                <div className="p-8 text-center text-slate-400 text-xs animate-pulse">Loading lesson resources...</div>
              ) : resourcesList.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-slate-200">
                  No resource files (PDFs, notes, manuals) attached to this lesson yet.
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {resourcesList.map((res) => (
                    <div key={res.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5 truncate">
                        <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                        <div className="truncate">
                          <p className="font-bold text-slate-900 truncate">{res.fileName}</p>
                          <span className="text-[10px] text-slate-400 font-mono">{res.fileType || 'Document'}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={res.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 bg-white hover:bg-slate-100 text-indigo-700 border border-slate-200 rounded-lg text-[11px] font-semibold flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download</span>
                        </a>
                        <button
                          onClick={() => handleDeleteResource(res.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Resource"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button onClick={() => setResourceLesson(null)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">
                  Close Drawer
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Attach Resource File */}
        {showAttachResourceModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl">
              <h3 className="text-base font-bold text-slate-900">Upload & Attach Resource File</h3>
              <p className="text-xs text-slate-500">Attach PDFs, lecture slides (.docx, .xlsx, .zip) up to 25MB.</p>

              <form onSubmit={handleUploadResource} className="space-y-4">
                <input
                  type="file"
                  required
                  accept=".pdf,.docx,.xlsx,.zip,.png,.jpg,.jpeg"
                  onChange={(e) => setResourceFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:bg-indigo-50 file:text-indigo-700 file:border-0 file:font-semibold"
                />

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAttachResourceModal(false)} className="px-4 py-2 text-xs text-slate-600">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!resourceFile || resourceSubmitting}
                    className="px-5 py-2 bg-indigo-600 text-white font-bold text-xs rounded-lg disabled:opacity-50"
                  >
                    {resourceSubmitting ? 'Uploading File...' : 'Upload & Attach'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: New Discussion Thread */}
        {showNewThreadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-2xl">
              <h3 className="text-lg font-bold text-slate-900">Create Announcement / Discussion Topic</h3>
              <form onSubmit={handleCreateThread} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Topic Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Guidance on Assignment 1 & Module 2 Setup"
                    value={newThreadTitle}
                    onChange={(e) => setNewThreadTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Message Body</label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Type details, instructions, or discussion prompt for students..."
                    value={newThreadContent}
                    onChange={(e) => setNewThreadContent(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowNewThreadModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-600">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={threadSubmitting}
                    className="px-5 py-2 bg-indigo-600 text-white font-bold text-xs rounded-lg disabled:opacity-50"
                  >
                    {threadSubmitting ? 'Publishing Topic...' : 'Publish Topic'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Standard Modals */}
        {showModuleModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl">
              <h3 className="text-lg font-bold text-slate-900">Add New Module</h3>
              <input
                type="text"
                required
                placeholder="e.g. Module 1: Architecture Overview"
                value={moduleTitle}
                onChange={(e) => setModuleTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowModuleModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-600">Cancel</button>
                <button onClick={handleAddModule} className="px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg">Save Module</button>
              </div>
            </div>
          </div>
        )}

        {showLessonModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl">
              <h3 className="text-lg font-bold text-slate-900">Add Lesson</h3>
              <input
                type="text"
                required
                placeholder="e.g. Lecture 1: Setup & Overview"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Lesson Type</label>
                <select
                  value={lessonType}
                  onChange={(e) => setLessonType(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="VIDEO">VIDEO (MP4 / HLS AES-128)</option>
                  <option value="QUIZ">QUIZ (Interactive Assessment)</option>
                  <option value="DOCUMENT">DOCUMENT (Notes & Resources)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Prerequisite Lesson</label>
                <select
                  value={prerequisiteLessonId || ''}
                  onChange={(e) => setPrerequisiteLessonId(e.target.value || null)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="">None (Unlocked immediately)</option>
                  {allPreviousLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title} ({l.type})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowLessonModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-600">Cancel</button>
                <button onClick={handleAddLesson} className="px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg">Save Lesson</button>
              </div>
            </div>
          </div>
        )}

        {videoLessonId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-bold text-slate-900">Upload MP4 Video Transcode</h3>
                <button
                  onClick={() => {
                    setVideoLessonId(null);
                    setUploadStatus('IDLE');
                    setVideoFile(null);
                  }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleVideoUpload} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Select Video File (MP4, MOV, MKV)
                  </label>
                  <input
                    type="file"
                    accept=".mp4,.mov,.mkv"
                    required
                    disabled={uploadStatus === 'UPLOADING' || uploadStatus === 'PROCESSING'}
                    onChange={(e) => {
                      setVideoFile(e.target.files?.[0] || null);
                      if (uploadStatus === 'FAILED') {
                        setUploadStatus('IDLE');
                      }
                    }}
                    className="w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                  />
                </div>

                {uploadStatus !== 'IDLE' && (
                  <div
                    className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs font-semibold ${
                      uploadStatus === 'READY'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : uploadStatus === 'FAILED'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    }`}
                  >
                    {uploadStatus === 'UPLOADING' && (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
                        <span>Uploading file to server...</span>
                      </>
                    )}
                    {uploadStatus === 'PROCESSING' && (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
                        <span>Status: PROCESSING (Transcoding HLS segments...)</span>
                      </>
                    )}
                    {uploadStatus === 'READY' && (
                      <>
                        <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="font-bold">Transcoding Complete (READY)</span>
                      </>
                    )}
                    {uploadStatus === 'FAILED' && (
                      <>
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span className="font-bold">Transcoding Failed. (Check server logs or FFmpeg)</span>
                      </>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setVideoLessonId(null);
                      setUploadStatus('IDLE');
                      setVideoFile(null);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
                  >
                    Close
                  </button>
                  {uploadStatus !== 'READY' && (
                    <button
                      type="submit"
                      disabled={!videoFile || uploadStatus === 'UPLOADING' || uploadStatus === 'PROCESSING'}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-all disabled:opacity-50"
                    >
                      {uploadStatus === 'FAILED' ? 'Retry Transcoding' : 'Start Transcoding'}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Video Preview Modal */}
        {previewVideoAssetId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-3xl space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">DRM Video Stream Preview</h3>
                <button onClick={() => setPreviewVideoAssetId(null)} className="text-slate-500 font-bold text-xs">
                  Close Preview
                </button>
              </div>
              <ProtectedPlayer videoAssetId={previewVideoAssetId} lessonId="" />
            </div>
          </div>
        )}

        {quizLessonId && (
          <QuizBuilder
            lessonId={quizLessonId}
            onClose={() => setQuizLessonId(null)}
            onCreated={() => fetchCourseDetails()}
          />
        )}

        {/* Modal: Course Settings & Zoom Ingestion Identifier */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Course & Zoom Settings</h3>
                  <p className="text-[11px] text-slate-500">Configure automated Zoom lecture cloud ingestion</p>
                </div>
                <button onClick={() => setShowSettingsModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveCourseSettings} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Course Code / Zoom Identifier
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. VMAF-TAX-01"
                    value={editCourseCode}
                    onChange={(e) => setEditCourseCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-indigo-500"
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                    Instructors must include this code in brackets in the Zoom meeting title (e.g., [VMAF-TAX-01] Lecture Title) for recordings to auto-upload here.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg disabled:opacity-50"
                  >
                    {savingSettings ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: EDIT MODULE */}
        {editingModule && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-900">Edit Module Title</h3>
                <button
                  onClick={() => setEditingModule(null)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateModule} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Module Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editModuleTitle}
                    onChange={(e) => setEditModuleTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditingModule(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!editModuleTitle.trim()}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg disabled:opacity-50"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: EDIT LESSON */}
        {editingLesson && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="text-base font-bold text-slate-900">Edit Lesson Details</h3>
                <button
                  onClick={() => setEditingLesson(null)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateLesson} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Lesson Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editLessonTitle}
                    onChange={(e) => setEditLessonTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Lesson Type
                  </label>
                  <select
                    value={editLessonType}
                    onChange={(e) => setEditLessonType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="VIDEO">VIDEO (DRM Video Recording)</option>
                    <option value="DOCUMENT">DOCUMENT (Notes & Resources)</option>
                    <option value="QUIZ">QUIZ (Assessment Studio)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Prerequisite Lesson (Optional)
                  </label>
                  <select
                    value={editPrereqId || ''}
                    onChange={(e) => setEditPrereqId(e.target.value || null)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">None (Freely accessible)</option>
                    {course?.modules
                      .flatMap((m) => m.lessons)
                      .filter((l) => l.id !== editingLesson.id)
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditingLesson(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!editLessonTitle.trim()}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg disabled:opacity-50"
                  >
                    Save Changes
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
