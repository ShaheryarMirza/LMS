import React, { useState, useEffect, useCallback } from 'react';
import '@livekit/components-styles';
import { LiveKitRoom } from '@livekit/components-react';
import { DisconnectReason } from 'livekit-client';
import { api } from '../services/api';
import { isNativeContainer } from '../utils/deviceFingerprint';
import { ZoomStyleClassroom } from '../components/ZoomStyleClassroom';
import {
  ShieldAlert,
  AlertCircle,
  Loader2,
  Lock,
  Download,
  ArrowLeft,
  RefreshCw,
  Radio,
} from 'lucide-react';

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

interface StudentLiveClassroomProps {
  sessionId?: string;
}

export const StudentLiveClassroom: React.FC<StudentLiveClassroomProps> = ({
  sessionId: propSessionId,
}) => {
  const isNative = isNativeContainer();

  const sessionId =
    propSessionId ||
    (typeof window !== 'undefined' ? window.location.pathname.split('/')[3] : '');

  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState<string>('');
  const [session, setSession] = useState<LiveSessionData | null>(null);
  const [classEnded, setClassEnded] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);

  // 1. Enforce Native Container Check (Requirement)
  // If user is accessing via standard web browser, block access and prompt desktop client
  if (!isNative) {
    return (
      <div className="min-h-screen bg-[#0B0F19] text-white flex flex-col items-center justify-center p-6 select-none">
        <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-48 h-48 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />

          <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto shadow-inner">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-950/80 border border-rose-500/40 text-rose-300 text-xs font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>Container Security Enforcement</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              VMAFINTAX Desktop Client Required
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Live interactive classrooms stream copyrighted curriculum and enforce OS-level screen
              recording blackout (blocking Bandicam, OBS, and screen grabbers).
            </p>
          </div>

          <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 text-left space-y-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
              Security Compliance Policy
            </span>
            <ul className="text-xs text-slate-300 space-y-1.5 list-disc list-inside">
              <li>Web browsers do not support hardware window display protection.</li>
              <li>Please open this session using the official VMAFINTAX Desktop application.</li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={() => (window.location.href = '/student/dashboard')}
              className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-all border border-slate-700 flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Dashboard</span>
            </button>
            <a
              href={`vmafintax://student/live/${sessionId}`}
              className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold transition-all shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Launch Desktop Client</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 2. Fetch LiveKit Token and Session
  const fetchJoinData = useCallback(async () => {
    if (!sessionId) {
      setConnectionError('Invalid live session identifier');
      setLoading(false);
      return;
    }

    try {
      setConnectionError(null);
      const res = await api.post(`/live/sessions/${sessionId}/join`);
      const data = res.data.data;
      setToken(data.token);
      setServerUrl(data.url);
      setSession(data.session);
    } catch (err: any) {
      console.error('Failed to join live classroom:', err);
      const message = err.response?.data?.message || err.message || '';
      if (message.toLowerCase().includes('ended')) {
        setClassEnded(true);
      } else {
        setConnectionError(
          'Unable to connect to Live Media Server. Please check your network or ensure LiveKit server is running.'
        );
      }
    } finally {
      setLoading(false);
      setIsRetrying(false);
    }
  }, [sessionId]);

  useEffect(() => {
    fetchJoinData();
  }, [fetchJoinData]);

  // Periodic Backend Session Status Verification (detect when class ends via API)
  useEffect(() => {
    if (!sessionId || classEnded) return;

    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/live/sessions/${sessionId}`);
        if (res.data?.data?.status === 'ENDED') {
          setClassEnded(true);
        }
      } catch (e) {
        // Silently skip transient polling errors
      }
    }, 15000);

    return () => clearInterval(interval);
  }, [sessionId, classEnded]);

  const handleRetryConnection = () => {
    setIsRetrying(true);
    setConnectionError(null);
    fetchJoinData();
  };

  const handleLeaveClass = () => {
    if (session?.courseId) {
      window.location.href = `/student/courses/${session.courseId}`;
    } else {
      window.location.href = '/student/dashboard';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white space-y-4 select-none">
        <Loader2 className="w-10 h-10 animate-spin text-emerald-500" />
        <div className="text-center space-y-1">
          <h2 className="text-lg font-bold">Joining Zoom-Style Live Classroom...</h2>
          <p className="text-xs text-neutral-400">Verifying course cohort enrollment & DRM tokens</p>
        </div>
      </div>
    );
  }

  // Determine if ready to connect
  const isReadyToConnect = Boolean(
    token &&
    serverUrl &&
    token.trim().length > 0 &&
    serverUrl.trim().length > 0 &&
    !classEnded
  );

  return (
    <div className="min-h-screen bg-black flex flex-col relative select-none">
      {/* Diagnostic Connection Error Banner */}
      {connectionError && (
        <div className="bg-rose-950/95 border-b border-rose-500/50 p-3.5 px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-200 z-50 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span className="font-semibold">{connectionError}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRetryConnection}
              disabled={isRetrying}
              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl font-bold flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
            >
              {isRetrying ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Reconnecting...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Connection</span>
                </>
              )}
            </button>
            <button
              onClick={() => (window.location.href = '/student/dashboard')}
              className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-xl font-bold transition-all cursor-pointer"
            >
              Dashboard
            </button>
          </div>
        </div>
      )}

      {/* LiveKit Room: High-Craft Zoom-Style Layout */}
      {session && (
        <LiveKitRoom
          video={false}
          audio={false}
          token={token || undefined}
          serverUrl={serverUrl || undefined}
          connect={isReadyToConnect && !connectionError}
          data-lk-theme="default"
          className="flex-1 flex flex-col h-screen"
          onDisconnected={(reason?: DisconnectReason) => {
            console.log('[StudentLiveClassroom] Disconnected reason:', reason);
            if (
              reason === DisconnectReason.ROOM_DELETED ||
              reason === DisconnectReason.ROOM_CLOSED
            ) {
              setClassEnded(true);
            } else if (reason === DisconnectReason.CLIENT_INITIATED) {
              // Intentionally left
            } else {
              setConnectionError(
                'Unable to connect to Live Media Server. Please check your network or ensure LiveKit server is running.'
              );
            }
          }}
          onError={(err: Error) => {
            console.error('[StudentLiveClassroom] Room error:', err);
            setConnectionError(
              'Unable to connect to Live Media Server. Please check your network or ensure LiveKit server is running.'
            );
          }}
        >
          <ZoomStyleClassroom
            role="STUDENT"
            sessionTitle={session.title}
            sessionId={session.id}
            courseId={session.courseId}
            courseTitle={session.course?.title}
            instructorId={session.instructor?.id}
            startedAt={session.startedAt}
            onLeaveOrEnd={handleLeaveClass}
          />
        </LiveKitRoom>
      )}

      {/* Class Ended Overlay / Redirect Modal */}
      {classEnded && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#1F1F1F] border border-neutral-800 rounded-3xl max-w-md w-full p-8 text-center text-white space-y-5 shadow-2xl">
            <div className="w-16 h-16 rounded-3xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
              <Radio className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-bold text-white">Live Session Concluded</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Instructor {session?.instructor?.fullName || 'the instructor'} has ended this live broadcast. A recording will
                be transcoded into your course curriculum shortly.
              </p>
            </div>

            <button
              onClick={() => {
                if (session?.courseId) {
                  window.location.href = `/student/courses/${session.courseId}`;
                } else {
                  window.location.href = '/student/dashboard';
                }
              }}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
            >
              Back to Course Curriculum
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
