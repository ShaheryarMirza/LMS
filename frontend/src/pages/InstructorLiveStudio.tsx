import React, { useState, useEffect } from 'react';
import '@livekit/components-styles';
import { LiveKitRoom } from '@livekit/components-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/common/Toast';
import { ZoomStyleClassroom } from '../components/ZoomStyleClassroom';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface LiveSessionData {
  id: string;
  courseId: string;
  title: string;
  roomName: string;
  status: 'SCHEDULED' | 'LIVE' | 'ENDED';
  startedAt?: string | null;
  course: {
    id: string;
    title: string;
    courseCode?: string | null;
  };
  instructor: {
    id: string;
    fullName: string;
    email: string;
  };
}

interface InstructorLiveStudioProps {
  sessionId?: string;
}

export const InstructorLiveStudio: React.FC<InstructorLiveStudioProps> = ({
  sessionId: propSessionId,
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const sessionId =
    propSessionId ||
    (typeof window !== 'undefined' ? window.location.pathname.split('/')[3] : '');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState<string>('');
  const [session, setSession] = useState<LiveSessionData | null>(null);

  // Fetch token and session metadata
  useEffect(() => {
    if (!sessionId) {
      setError('Invalid live session ID');
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);

    api
      .post(`/live/sessions/${sessionId}/join`)
      .then((res) => {
        if (!isMounted) return;
        const data = res.data.data;
        setToken(data.token);
        setServerUrl(data.url);
        setSession(data.session);
        setLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Failed to join live session studio:', err);
        setError(err.response?.data?.message || 'Failed to initialize live studio connection.');
        setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [sessionId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white space-y-4">
        <Loader2 className="w-10 h-10 animate-spin text-emerald-500" />
        <div className="text-center space-y-1">
          <h2 className="text-lg font-bold">Initializing Zoom-Style Live Studio...</h2>
          <p className="text-xs text-neutral-400">Negotiating WebRTC SFU & generating access keys</p>
        </div>
      </div>
    );
  }

  if (error || !token || !serverUrl || !session) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white p-6">
        <div className="max-w-md w-full bg-[#1F1F1F] border border-neutral-800 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold">Broadcast Initialization Error</h2>
            <p className="text-xs text-neutral-400 leading-relaxed">{error || 'Unable to join session'}</p>
          </div>
          <button
            onClick={() => (window.location.href = '/instructor/dashboard')}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
          >
            Return to Instructor Dashboard
          </button>
        </div>
      </div>
    );
  }

  const isReadyToConnect = Boolean(token && serverUrl && token.trim().length > 0 && serverUrl.trim().length > 0);

  return (
    <div className="min-h-screen bg-black flex flex-col">
      <LiveKitRoom
        video={false}
        audio={false}
        token={token}
        serverUrl={serverUrl}
        connect={isReadyToConnect}
        data-lk-theme="default"
        className="flex-1 flex flex-col h-screen"
      >
        <ZoomStyleClassroom
          role="INSTRUCTOR"
          sessionTitle={session.title}
          sessionId={session.id}
          courseId={session.courseId}
          courseTitle={session.course?.title}
          instructorId={session.instructor?.id}
          startedAt={session.startedAt}
          onLeaveOrEnd={() => {
            window.location.href = `/instructor/courses/${session.courseId}`;
          }}
        />
      </LiveKitRoom>
    </div>
  );
};
