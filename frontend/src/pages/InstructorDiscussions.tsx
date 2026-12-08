import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { InstructorLayout } from '../layouts/InstructorLayout';
import { useAuth } from '../context/AuthContext';
import {
  MessageSquare,
  Search,
  Filter,
  Send,
  Trash2,
  Pin,
  PinOff,
  User as UserIcon,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  Sparkles,
  ChevronRight,
  BookOpen,
  MessageCircle,
  HelpCircle,
  X,
} from 'lucide-react';

interface Author {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

interface ForumReply {
  id: string;
  content: string;
  createdAt: string;
  author: Author;
}

interface ForumThread {
  id: string;
  title: string;
  content: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  course: {
    id: string;
    title: string;
  };
  author: Author;
  _count?: {
    replies: number;
  };
  replies?: ForumReply[];
}

interface CourseItem {
  id: string;
  title: string;
}

export const InstructorDiscussions: React.FC = () => {
  const { user } = useAuth();

  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [replyLoading, setReplyLoading] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // 1. Fetch Instructor Courses for Filter
  useEffect(() => {
    api.get('/courses')
      .then((res) => {
        setCourses(res.data.data || []);
      })
      .catch((err) => {
        console.error('Failed to load instructor courses:', err);
      });
  }, []);

  // 2. Fetch Threads
  const fetchThreads = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const url =
        selectedCourseId !== 'ALL'
          ? `/forum/instructor-threads?courseId=${selectedCourseId}`
          : '/forum/instructor-threads';
      const res = await api.get(url);
      const data: ForumThread[] = res.data.data || [];
      setThreads(data);

      // Auto-select first thread if none selected or if previously selected is no longer in list
      if (data.length > 0) {
        if (!activeThreadId || !data.some((t) => t.id === activeThreadId)) {
          setActiveThreadId(data[0].id);
        }
      } else {
        setActiveThreadId(null);
      }
    } catch (err: any) {
      console.error('Failed to load instructor threads:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to load forum threads.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchThreads();
  }, [selectedCourseId]);

  // 3. Filtered Threads
  const filteredThreads = useMemo(() => {
    if (!searchQuery.trim()) return threads;
    const query = searchQuery.toLowerCase();
    return threads.filter((t) => {
      const titleMatch = t.title.toLowerCase().includes(query);
      const contentMatch = t.content.toLowerCase().includes(query);
      const authorMatch = t.author.fullName.toLowerCase().includes(query);
      const courseMatch = t.course?.title?.toLowerCase().includes(query);
      return titleMatch || contentMatch || authorMatch || courseMatch;
    });
  }, [threads, searchQuery]);

  // Active Thread Data
  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) || null;
  }, [threads, activeThreadId]);

  // 4. KPI Calculations
  const stats = useMemo(() => {
    const totalThreads = threads.length;
    const unansweredCount = threads.filter((t) => !t.replies || t.replies.length === 0).length;
    const pinnedCount = threads.filter((t) => t.isPinned).length;
    const totalReplies = threads.reduce((acc, curr) => acc + (curr.replies?.length || curr._count?.replies || 0), 0);
    return { totalThreads, unansweredCount, pinnedCount, totalReplies };
  }, [threads]);

  // 5. Post Reply
  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadId || !replyText.trim()) return;

    setReplyLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.post(`/forum/threads/${activeThreadId}/replies`, {
        content: replyText.trim(),
      });
      const newReply: ForumReply = res.data.data;

      // Update local state smoothly
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id === activeThreadId) {
            const updatedReplies = [...(t.replies || []), newReply];
            return {
              ...t,
              replies: updatedReplies,
              _count: { replies: updatedReplies.length },
            };
          }
          return t;
        })
      );

      setReplyText('');
      setSuccessMsg('Instructor reply posted successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Failed to post reply:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to post reply.');
    } finally {
      setReplyLoading(false);
    }
  };

  // 6. Toggle Pin Thread
  const handleTogglePin = async (threadId: string) => {
    try {
      const res = await api.patch(`/forum/threads/${threadId}/pin`);
      const updated = res.data.data;
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, isPinned: updated.isPinned } : t))
      );
      setSuccessMsg(updated.isPinned ? 'Thread pinned to top.' : 'Thread unpinned.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Failed to pin thread:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to update thread pin status.');
    }
  };

  // 7. Delete Thread
  const handleDeleteThread = async (threadId: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this discussion thread and all its replies?')) {
      return;
    }
    try {
      await api.delete(`/forum/threads/${threadId}`);
      setThreads((prev) => prev.filter((t) => t.id !== threadId));
      if (activeThreadId === threadId) {
        setActiveThreadId(null);
      }
      setSuccessMsg('Thread deleted successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Failed to delete thread:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to delete thread.');
    }
  };

  // 8. Delete Reply
  const handleDeleteReply = async (replyId: string) => {
    if (!window.confirm('Are you sure you want to delete this reply?')) {
      return;
    }
    try {
      await api.delete(`/forum/replies/${replyId}`);
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id === activeThreadId) {
            const updatedReplies = (t.replies || []).filter((r) => r.id !== replyId);
            return {
              ...t,
              replies: updatedReplies,
              _count: { replies: updatedReplies.length },
            };
          }
          return t;
        })
      );
      setSuccessMsg('Reply deleted.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Failed to delete reply:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to delete reply.');
    }
  };

  // Format Date helper
  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <InstructorLayout activeView="DISCUSSIONS">
      <div className="space-y-6">
        {/* Alerts */}
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs font-semibold text-rose-800 shadow-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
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

        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs font-semibold text-emerald-800 shadow-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button
              onClick={() => setSuccessMsg(null)}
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
                <MessageSquare className="w-4 h-4" />
              </div>
              Q&A & Course Discussions
            </h2>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Answer student questions, clarify curriculum topics, and moderate community conversations across your assigned courses.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchThreads}
              disabled={loading}
              className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl transition-all shadow-2xs hover:text-slate-900 disabled:opacity-50"
              title="Refresh Discussions"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100 shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Questions</p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.totalThreads}</h3>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl border border-amber-100 shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Awaiting Answers</p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.unansweredCount}</h3>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100 shrink-0">
              <Pin className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pinned Topics</p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.pinnedCount}</h3>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3.5">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Responses</p>
              <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">{stats.totalReplies}</h3>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search discussions by topic, question, or student name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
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

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Enrolled Courses ({courses.length})</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Main Q&A Workspace Layout: Split Column Master-Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Threads Feed (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Discussions ({filteredThreads.length})
              </span>
            </div>

            {loading ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
                <RefreshCw className="w-6 h-6 text-indigo-600 animate-spin mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-700">Loading Discussions...</p>
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-2.5">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-800">No Discussions Found</h4>
                <p className="text-[11px] text-slate-500 mt-1">
                  {threads.length === 0
                    ? 'No students have posted questions in these courses yet.'
                    : 'No discussions match your filter criteria.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[750px] overflow-y-auto pr-1">
                {filteredThreads.map((thread) => {
                  const isSelected = thread.id === activeThreadId;
                  const replyCount = thread.replies?.length ?? thread._count?.replies ?? 0;
                  const hasReplies = replyCount > 0;

                  return (
                    <button
                      key={thread.id}
                      onClick={() => setActiveThreadId(thread.id)}
                      className={`w-full text-left p-4 rounded-2xl border transition-all flex flex-col gap-2 ${
                        isSelected
                          ? 'bg-white border-indigo-600 shadow-md ring-2 ring-indigo-500/10'
                          : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs hover:bg-slate-50/50'
                      }`}
                    >
                      {/* Top Badges & Meta */}
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 truncate max-w-[160px]">
                          {thread.course?.title || 'Course'}
                        </span>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {thread.isPinned && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <Pin className="w-2.5 h-2.5 fill-current" />
                              Pinned
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              hasReplies
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            <MessageCircle className="w-2.5 h-2.5" />
                            {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
                          </span>
                        </div>
                      </div>

                      {/* Title & Preview */}
                      <div>
                        <h4
                          className={`text-xs font-extrabold line-clamp-1 ${
                            isSelected ? 'text-indigo-900' : 'text-slate-900'
                          }`}
                        >
                          {thread.title}
                        </h4>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                          {thread.content}
                        </p>
                      </div>

                      {/* Author & Timestamp */}
                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100 mt-1">
                        <div className="flex items-center gap-1.5">
                          <div className="w-4 h-4 rounded-full bg-slate-200 text-slate-700 font-bold flex items-center justify-center text-[9px]">
                            {thread.author?.fullName?.charAt(0) || 'S'}
                          </div>
                          <span className="font-semibold text-slate-600 truncate max-w-[120px]">
                            {thread.author?.fullName}
                          </span>
                        </div>
                        <span>{formatDate(thread.createdAt)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Active Thread Detail & Discussion Drawer (7 cols) */}
          <div className="lg:col-span-7">
            {activeThread ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
                {/* Thread Header Bar */}
                <div className="p-5 border-b border-slate-100 bg-slate-50/50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-lg border border-indigo-100">
                          {activeThread.course?.title}
                        </span>
                        {activeThread.isPinned && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                            <Pin className="w-3 h-3 fill-current" />
                            Pinned Topic
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 mt-1">
                        {activeThread.title}
                      </h3>
                    </div>

                    {/* Moderation Controls: Pin & Delete */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleTogglePin(activeThread.id)}
                        className={`p-2 rounded-xl border text-xs font-bold transition-all flex items-center gap-1 ${
                          activeThread.isPinned
                            ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                        title={activeThread.isPinned ? 'Unpin Discussion' : 'Pin to Top'}
                      >
                        {activeThread.isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                        <span className="hidden sm:inline">
                          {activeThread.isPinned ? 'Unpin' : 'Pin'}
                        </span>
                      </button>

                      <button
                        onClick={() => handleDeleteThread(activeThread.id)}
                        className="p-2 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-xl transition-all"
                        title="Delete Entire Discussion Thread"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Student Question Card */}
                  <div className="mt-4 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {activeThread.author?.fullName?.charAt(0) || 'S'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-slate-900">{activeThread.author?.fullName}</p>
                          <span className="text-[10px] text-slate-500 font-medium font-mono">
                            {activeThread.author?.email}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400">{formatDate(activeThread.createdAt)}</p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {activeThread.content}
                    </p>
                  </div>
                </div>

                {/* Discussion Replies Feed */}
                <div className="p-5 space-y-4 max-h-[420px] overflow-y-auto bg-[#F8FAFC]">
                  <div className="flex items-center justify-between">
                    <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                      Answers & Replies ({(activeThread.replies || []).length})
                    </h5>
                  </div>

                  {(activeThread.replies || []).length === 0 ? (
                    <div className="py-8 text-center bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-2 border border-amber-100">
                        <HelpCircle className="w-4 h-4" />
                      </div>
                      <p className="text-xs font-bold text-slate-800">No replies yet</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Be the first to answer this student's inquiry using the composition box below.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(activeThread.replies || []).map((reply) => {
                        const isInstructorReply =
                          reply.author?.role === 'INSTRUCTOR' || reply.author?.role === 'SUPER_ADMIN';

                        return (
                          <div
                            key={reply.id}
                            className={`p-4 rounded-xl border transition-all ${
                              isInstructorReply
                                ? 'bg-indigo-50/50 border-indigo-200 shadow-2xs'
                                : 'bg-white border-slate-200 shadow-2xs'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <div className="flex items-center gap-2">
                                <div
                                  className={`w-6 h-6 rounded-full font-bold text-[10px] flex items-center justify-center shrink-0 ${
                                    isInstructorReply
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {reply.author?.fullName?.charAt(0) || 'U'}
                                </div>
                                <span className="text-xs font-bold text-slate-900">
                                  {reply.author?.fullName}
                                </span>
                                {isInstructorReply && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-600 text-white shadow-2xs">
                                    Instructor Answer
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-slate-400">
                                  {formatDate(reply.createdAt)}
                                </span>
                                <button
                                  onClick={() => handleDeleteReply(reply.id)}
                                  className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                  title="Delete Reply"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                              {reply.content}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Reply Composition Box */}
                <div className="p-4 bg-white border-t border-slate-200">
                  <form onSubmit={handlePostReply} className="space-y-3">
                    <div className="relative">
                      <textarea
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write an official instructor answer or clarification..."
                        rows={3}
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">
                        Posting as <strong className="text-slate-700">{user?.fullName || 'Instructor'}</strong> (Instructor Badge)
                      </span>
                      <button
                        type="submit"
                        disabled={replyLoading || !replyText.trim()}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 disabled:opacity-50 disabled:pointer-events-none"
                      >
                        {replyLoading ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>{replyLoading ? 'Posting...' : 'Post Instructor Answer'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">No Discussion Selected</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Select a student discussion topic from the left feed to review questions, post instructor answers, and manage community moderation.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </InstructorLayout>
  );
};

export default InstructorDiscussions;
