import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { MessageSquare, Send, User as UserIcon, Trash2, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface ForumReply {
  id: string;
  content: string;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    role: string;
  };
}

interface ForumThread {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    role: string;
  };
  replyCount?: number;
  replies?: ForumReply[];
}

interface ForumSectionProps {
  courseId: string;
}

export const ForumSection: React.FC<ForumSectionProps> = ({ courseId }) => {
  const { user } = useAuth();
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [activeThread, setActiveThread] = useState<ForumThread | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // New Thread Form
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [showNewThread, setShowNewThread] = useState(false);

  // New Reply Input
  const [replyContent, setReplyContent] = useState('');

  const fetchThreads = () => {
    setLoading(true);
    api.get(`/courses/${courseId}/forum/threads`)
      .then((res) => {
        setThreads(res.data.data.threads || []);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchThreads();
  }, [courseId]);

  const loadThreadDetails = (threadId: string) => {
    api.get(`/forum/threads/${threadId}`)
      .then((res) => setActiveThread(res.data.data))
      .catch((err) => console.error(err));
  };

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newContent) return;

    try {
      await api.post(`/courses/${courseId}/forum/threads`, {
        title: newTitle,
        content: newContent,
      });
      setNewTitle('');
      setNewContent('');
      setShowNewThread(false);
      fetchThreads();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create thread.');
    }
  };

  const handleCreateReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyContent) return;

    try {
      await api.post(`/forum/threads/${activeThread.id}/replies`, {
        content: replyContent,
      });
      setReplyContent('');
      loadThreadDetails(activeThread.id);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to post reply.');
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    if (!confirm('Are you sure you want to delete this thread?')) return;
    try {
      await api.delete(`/forum/threads/${threadId}`);
      if (activeThread?.id === threadId) setActiveThread(null);
      fetchThreads();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete thread.');
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-indigo-600" />
          <span>Course Discussion Forum</span>
        </h3>
        <button
          onClick={() => setShowNewThread(!showNewThread)}
          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg transition-all flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>New Discussion Thread</span>
        </button>
      </div>

      {/* New Thread Modal / Form */}
      {showNewThread && (
        <form onSubmit={handleCreateThread} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">Start Discussion</h4>
          <input
            type="text"
            placeholder="Thread Topic / Question Title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500"
          />
          <textarea
            rows={3}
            placeholder="Detailed discussion body..."
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewThread(false)}
              className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded-lg shadow-sm"
            >
              Publish Thread
            </button>
          </div>
        </form>
      )}

      {/* Split Thread List & Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Threads List */}
        <div className="space-y-3 lg:col-span-1 border-r border-slate-100 pr-0 lg:pr-4">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Recent Threads</span>
          {loading ? (
            <p className="text-xs text-slate-400 animate-pulse">Loading threads...</p>
          ) : threads.length === 0 ? (
            <p className="text-xs text-slate-400 italic">No threads started yet.</p>
          ) : (
            threads.map((t) => (
              <button
                key={t.id}
                onClick={() => loadThreadDetails(t.id)}
                className={`w-full text-left p-3 rounded-lg border transition-all ${
                  activeThread?.id === t.id
                    ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 font-medium'
                    : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800'
                }`}
              >
                <p className="text-xs font-bold line-clamp-1">{t.title}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                  <span>{t.author.fullName}</span>
                  <span>{t.replyCount || 0} replies</span>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Active Thread Detail & Replies */}
        <div className="lg:col-span-2 space-y-4">
          {activeThread ? (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-sm">{activeThread.title}</h4>
                  {(activeThread.author.id === user?.id || user?.role === 'ADMIN') && (
                    <button
                      onClick={() => handleDeleteThread(activeThread.id)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-700 whitespace-pre-line">{activeThread.content}</p>
                <span className="text-[11px] text-slate-400 block pt-1">
                  Posted by <strong>{activeThread.author.fullName}</strong> ({activeThread.author.role})
                </span>
              </div>

              {/* Replies List */}
              <div className="space-y-2 pl-4 border-l-2 border-indigo-100">
                <span className="text-xs font-semibold text-slate-500 block">Replies</span>
                {activeThread.replies?.map((r) => (
                  <div key={r.id} className="p-3 bg-white rounded-lg border border-slate-200 text-xs space-y-1">
                    <p className="text-slate-800">{r.content}</p>
                    <span className="text-[10px] text-slate-400 block">
                      {r.author.fullName} • {new Date(r.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>

              {/* Reply Form */}
              <form onSubmit={handleCreateReply} className="flex gap-2 pt-2">
                <input
                  type="text"
                  placeholder="Write a reply..."
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={!replyContent}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="p-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">
              <p className="text-xs">Select a discussion thread from the left list to view details and replies.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
