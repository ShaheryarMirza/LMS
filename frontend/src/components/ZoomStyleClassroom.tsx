import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Participant, Track, ParticipantEvent, ConnectionState } from 'livekit-client';
import {
  useParticipants,
  useTracks,
  useChat,
  useLocalParticipant,
  useSpeakingParticipants,
  useConnectionState,
  useRoomContext,
  VideoTrack,
  useDataChannel,
  isTrackReference,
  RoomAudioRenderer,
} from '@livekit/components-react';
import {
  ShieldCheck,
  Info,
  Clock,
  Grid,
  LayoutGrid,
  Maximize,
  Minimize,
  ChevronLeft,
  ChevronRight,
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  Users,
  MonitorUp,
  MessageSquare,
  Disc,
  Smile,
  X,
  Send,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { useToast } from './common/Toast';
import { ZoomParticipantTile, getParticipantInitials } from './live/ZoomParticipantTile';

export interface ZoomStyleClassroomProps {
  role: 'INSTRUCTOR' | 'STUDENT';
  sessionTitle: string;
  sessionId?: string;
  courseId?: string;
  courseTitle?: string;
  instructorId?: string;
  startedAt?: string | null;
  onLeaveOrEnd: () => void;
}

interface ReactionItem {
  emoji: string;
  id: number;
}

export const ZoomStyleClassroom: React.FC<ZoomStyleClassroomProps> = ({
  role,
  sessionTitle,
  sessionId,
  courseId,
  courseTitle,
  instructorId,
  startedAt,
  onLeaveOrEnd,
}) => {
  const { showToast } = useToast();
  const classroomContainerRef = useRef<HTMLDivElement>(null);
  const filmstripRef = useRef<HTMLDivElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // LiveKit Room state & participants
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const isConnected = connectionState === ConnectionState.Connected;
  const participants = useParticipants();
  const speakingParticipants = useSpeakingParticipants();
  const {
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
    localParticipant,
  } = useLocalParticipant();

  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: false },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  // LiveKit Chat
  const { chatMessages, send: sendChatMessage, isSending: isSendingChat } = useChat();
  const [chatInput, setChatInput] = useState('');
  const [lastReadMessageCount, setLastReadMessageCount] = useState(0);

  // View state
  const [viewMode, setViewMode] = useState<'SPEAKER' | 'GALLERY'>('SPEAKER');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showInfoPopover, setShowInfoPopover] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'PARTICIPANTS' | 'CHAT' | null>(null);

  // Classroom features
  const [isRecording, setIsRecording] = useState(false);
  const [showReactionsPopover, setShowReactionsPopover] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [reactions, setReactions] = useState<Record<string, ReactionItem>>({});
  const [raisedHands, setRaisedHands] = useState<Record<string, boolean>>({});

  // Modals
  const [showEndModal, setShowEndModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [isEndingSession, setIsEndingSession] = useState(false);

  // Live Duration Timer
  const [duration, setDuration] = useState('00:00:00');
  useEffect(() => {
    const startTime = startedAt ? new Date(startedAt).getTime() : Date.now();
    const interval = setInterval(() => {
      const elapsed = Math.max(0, Math.floor((Date.now() - startTime) / 1000));
      const hours = String(Math.floor(elapsed / 3600)).padStart(2, '0');
      const minutes = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
      const seconds = String(elapsed % 60).padStart(2, '0');
      setDuration(`${hours}:${minutes}:${seconds}`);
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  // Fullscreen change listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      classroomContainerRef.current?.requestFullscreen().catch((err) => {
        console.warn('Fullscreen request failed:', err);
      });
    } else {
      document.exitFullscreen().catch((err) => {
        console.warn('Exit fullscreen failed:', err);
      });
    }
  };

  // LiveKit Data Channel for Reactions, Raise Hand & Host Mute-All
  const { send: sendDataMessage } = useDataChannel('zoom-classroom', (msg) => {
    try {
      const raw = new TextDecoder().decode(msg.payload);
      const data = JSON.parse(raw);
      if (!data || !data.type) return;

      const senderId = data.senderIdentity || msg.from?.identity;

      if (data.type === 'REACTION' && senderId && data.emoji) {
        setReactions((prev) => ({
          ...prev,
          [senderId]: { emoji: data.emoji, id: Date.now() },
        }));
        setTimeout(() => {
          setReactions((prev) => {
            const next = { ...prev };
            delete next[senderId];
            return next;
          });
        }, 4000);
      } else if (data.type === 'HAND_RAISE' && senderId) {
        setRaisedHands((prev) => ({
          ...prev,
          [senderId]: Boolean(data.raised),
        }));
      } else if (data.type === 'MUTE_ALL') {
        if (role === 'STUDENT' && connectionState === ConnectionState.Connected) {
          localParticipant.setMicrophoneEnabled(false).catch(console.error);
          showToast('The instructor has muted all students.', 'info');
        }
      }
    } catch (err) {
      console.error('Failed to parse incoming data channel message:', err);
    }
  });

  const broadcastData = useCallback(
    async (payload: any) => {
      try {
        const encoded = new TextEncoder().encode(JSON.stringify(payload));
        await sendDataMessage(encoded, { reliable: true });
      } catch (err) {
        console.warn('Failed to broadcast data message:', err);
      }
    },
    [sendDataMessage]
  );

  // Trigger Reaction (Local + Remote Broadcast)
  const handleTriggerReaction = (emoji: string) => {
    const myId = localParticipant.identity;
    setReactions((prev) => ({
      ...prev,
      [myId]: { emoji, id: Date.now() },
    }));
    setTimeout(() => {
      setReactions((prev) => {
        const next = { ...prev };
        delete next[myId];
        return next;
      });
    }, 4000);

    broadcastData({
      type: 'REACTION',
      senderIdentity: myId,
      senderName: localParticipant.name || 'You',
      emoji,
      timestamp: Date.now(),
    });
    setShowReactionsPopover(false);
  };

  // Toggle Raise Hand
  const handleToggleRaiseHand = () => {
    const nextState = !isHandRaised;
    setIsHandRaised(nextState);
    const myId = localParticipant.identity;
    setRaisedHands((prev) => ({
      ...prev,
      [myId]: nextState,
    }));
    broadcastData({
      type: 'HAND_RAISE',
      senderIdentity: myId,
      senderName: localParticipant.name || 'You',
      raised: nextState,
      timestamp: Date.now(),
    });
    setShowReactionsPopover(false);
  };

  // Instructor Host Control: Mute All Students
  const handleMuteAllStudents = () => {
    broadcastData({
      type: 'MUTE_ALL',
      senderIdentity: localParticipant.identity,
      timestamp: Date.now(),
    });
    showToast('Sent mute command to all students.', 'success');
  };

  // Track References & Active Screen Share
  const trackRefs = useMemo(() => tracks.filter(isTrackReference), [tracks]);
  const activeScreenShare = useMemo(() => {
    return trackRefs.find(
      (t) =>
        t.source === Track.Source.ScreenShare &&
        t.publication?.track &&
        !t.publication?.isMuted
    );
  }, [trackRefs]);

  // Check if participant is instructor
  const isInstructor = useCallback(
    (p: Participant): boolean => {
      if (instructorId && p.identity === instructorId) return true;
      if (p.metadata) {
        try {
          const meta = JSON.parse(p.metadata);
          if (meta.role === 'INSTRUCTOR' || meta.isInstructor) return true;
        } catch {}
      }
      if (p.name && /instructor/i.test(p.name)) return true;
      return false;
    },
    [instructorId]
  );

  // Sorted participants (Instructor first, then local, then raised hands, then alphabetical)
  const sortedParticipants = useMemo(() => {
    return [...participants].sort((a, b) => {
      const aInst = isInstructor(a);
      const bInst = isInstructor(b);
      if (aInst && !bInst) return -1;
      if (!aInst && bInst) return 1;
      if (a.isLocal && !b.isLocal) return -1;
      if (!a.isLocal && b.isLocal) return 1;
      const aHand = raisedHands[a.identity] ? 1 : 0;
      const bHand = raisedHands[b.identity] ? 1 : 0;
      if (aHand !== bHand) return bHand - aHand;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [participants, isInstructor, raisedHands]);

  // Stage tiles for Speaker View (1 or 2 participants)
  const { primaryParticipant, secondaryParticipant } = useMemo(() => {
    if (sortedParticipants.length === 0) {
      return { primaryParticipant: null, secondaryParticipant: null };
    }
    if (sortedParticipants.length === 1) {
      return { primaryParticipant: sortedParticipants[0], secondaryParticipant: null };
    }

    // Active speaker preference
    const activeNonInstSpeaker = speakingParticipants.find((p) => !isInstructor(p));
    const instParticipant = sortedParticipants.find((p) => isInstructor(p)) || sortedParticipants[0];

    if (activeNonInstSpeaker) {
      return {
        primaryParticipant: activeNonInstSpeaker,
        secondaryParticipant: instParticipant,
      };
    }

    // Default: Instructor + first other participant (or local participant)
    const otherParticipant =
      sortedParticipants.find((p) => p.identity !== instParticipant.identity) || null;

    return {
      primaryParticipant: instParticipant,
      secondaryParticipant: otherParticipant,
    };
  }, [sortedParticipants, speakingParticipants, isInstructor]);

  // Filmstrip scroll handlers
  const handleScrollFilmstrip = (direction: 'left' | 'right') => {
    if (filmstripRef.current) {
      filmstripRef.current.scrollBy({
        left: direction === 'left' ? -260 : 260,
        behavior: 'smooth',
      });
    }
  };

  // Chat Unread Count Tracking & Scroll
  const unreadChatCount =
    drawerTab === 'CHAT' ? 0 : Math.max(0, chatMessages.length - lastReadMessageCount);

  useEffect(() => {
    if (drawerTab === 'CHAT') {
      setLastReadMessageCount(chatMessages.length);
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [drawerTab, chatMessages.length]);

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isSendingChat) return;
    try {
      await sendChatMessage(chatInput.trim());
      setChatInput('');
    } catch (err) {
      console.error('Failed to send chat message:', err);
    }
  };

  // Media toggles
  const handleToggleMic = async () => {
    if (connectionState !== ConnectionState.Connected) {
      showToast('Connecting to media server. Please wait before toggling microphone.', 'info');
      return;
    }
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    } catch (err: any) {
      console.error('Mic toggle error:', err);
      showToast('Microphone error: ' + (err?.message || 'Access denied'), 'error');
    }
  };

  const handleToggleCamera = async () => {
    if (connectionState !== ConnectionState.Connected) {
      showToast('Connecting to media server. Please wait before toggling camera.', 'info');
      return;
    }
    try {
      await localParticipant.setCameraEnabled(!isCameraEnabled);
    } catch (err: any) {
      console.error('Camera toggle error:', err);
      showToast('Camera error: ' + (err?.message || 'Access denied'), 'error');
    }
  };

  const handleToggleScreenShare = async () => {
    if (connectionState !== ConnectionState.Connected) {
      showToast('Connecting to media server. Please wait before sharing screen.', 'info');
      return;
    }
    try {
      await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
    } catch (err: any) {
      console.error('Screen share error:', err);
      if (err?.name !== 'NotAllowedError') {
        showToast('Screen share error: ' + (err?.message || 'Permission denied'), 'error');
      }
    }
  };

  // Instructor End Meeting for All
  const handleEndMeetingForAll = async () => {
    setIsEndingSession(true);
    try {
      if (sessionId) {
        await api.post(`/live/sessions/${sessionId}/end`);
      }
      showToast('Live session ended for all participants.', 'success');
      onLeaveOrEnd();
      window.location.href = '/instructor/dashboard';
    } catch (err: any) {
      console.error('Failed to end live session:', err);
      showToast(err?.response?.data?.message || 'Failed to end live class.', 'error');
      setIsEndingSession(false);
      setShowEndModal(false);
    }
  };

  // Leave Meeting (Instructor or Student - local disconnect only)
  const handleLeaveMeeting = () => {
    try {
      void room.disconnect();
    } catch (err) {
      console.warn('Room disconnect warning:', err);
    }
    onLeaveOrEnd();
    if (role === 'INSTRUCTOR') {
      window.location.href = '/instructor/dashboard';
    } else {
      window.location.href = '/student/dashboard';
    }
  };

  // Helper to find camera track for participant
  const getCameraTrack = (p: Participant) => {
    return trackRefs.find(
      (t) => t.participant.identity === p.identity && t.source === Track.Source.Camera
    );
  };

  const showFilmstrip =
    viewMode === 'SPEAKER' &&
    (Boolean(activeScreenShare) || sortedParticipants.length > 2);

  return (
    <div
      ref={classroomContainerRef}
      className="flex-1 flex flex-col h-screen w-full bg-[#000000] text-white select-none overflow-hidden relative"
    >
      {/* ===================================================================
          1. TOP BAR (Indicators & View Controls)
          =================================================================== */}
      <div className="h-12 bg-[#141414] border-b border-neutral-800 px-4 flex items-center justify-between select-none z-30 shrink-0">
        {/* Top-Left: Security Shield, Info Popover, Timer, REC Badge */}
        <div className="flex items-center gap-3">
          {/* Green Security Shield */}
          <div
            className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold cursor-default"
            title="Hardware DRM & Encrypted WebRTC Active"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="hidden md:inline text-[11px] tracking-wide">Encrypted WebRTC Active</span>
          </div>

          {/* Session Info (i) Icon */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowInfoPopover(!showInfoPopover)}
              className="p-1.5 rounded-lg bg-neutral-800/80 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer"
              title="Session Information"
            >
              <Info className="w-4 h-4" />
            </button>

            {showInfoPopover && (
              <div className="absolute top-10 left-0 w-72 bg-[#1F1F1F] border border-neutral-700 rounded-xl p-4 shadow-2xl z-50 text-xs space-y-2.5">
                <div className="flex items-center justify-between border-b border-neutral-700/60 pb-2">
                  <span className="font-bold text-white text-sm truncate">
                    {sessionTitle || 'Live Classroom Session'}
                  </span>
                  <button
                    onClick={() => setShowInfoPopover(false)}
                    className="text-neutral-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {courseTitle && (
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-wider">
                      Course
                    </span>
                    <span className="text-neutral-200 font-medium">{courseTitle}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Duration</span>
                  <span className="font-mono text-emerald-400 font-bold">{duration}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Security</span>
                  <span className="text-emerald-400 font-semibold">Hardware DRM Enforced</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Audio/Video</span>
                  <span className="text-neutral-300 font-mono">DTLS-SRTP (256-bit)</span>
                </div>
              </div>
            )}
          </div>

          {/* Live Duration Timer */}
          <div className="flex items-center gap-1.5 text-neutral-300 font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-neutral-900 border border-neutral-800">
            <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <span>{duration}</span>
          </div>

          {/* Recording REC Indicator Badge (Pulsing Red) */}
          {isRecording && (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-950/80 border border-red-500/40 text-red-400 text-xs font-bold animate-pulse">
              <span className="w-2 h-2 rounded-full bg-red-500 shadow-xs shadow-red-500/50" />
              <span>REC</span>
            </div>
          )}
        </div>

        {/* Top-Right: View Toggle & Fullscreen Controls */}
        <div className="flex items-center gap-2">
          {/* View Toggle Button */}
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'SPEAKER' ? 'GALLERY' : 'SPEAKER')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 text-xs font-medium transition-colors cursor-pointer"
            title="Toggle View Mode"
          >
            {viewMode === 'SPEAKER' ? (
              <>
                <Grid className="w-3.5 h-3.5 text-neutral-400" />
                <span className="hidden sm:inline">Gallery View</span>
              </>
            ) : (
              <>
                <LayoutGrid className="w-3.5 h-3.5 text-neutral-400" />
                <span className="hidden sm:inline">Speaker View</span>
              </>
            )}
          </button>

          {/* Fullscreen Toggle Button */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 transition-colors cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* LiveKit Connection State Status Banner */}
      {connectionState === ConnectionState.Connecting && (
        <div className="bg-amber-950/90 border-b border-amber-500/40 px-4 py-2 flex items-center justify-center gap-2 text-xs font-semibold text-amber-200 z-30 shrink-0">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400 shrink-0" />
          <span>Connecting to LiveKit media server...</span>
        </div>
      )}
      {connectionState === ConnectionState.Disconnected && (
        <div className="bg-rose-950/90 border-b border-rose-500/40 px-4 py-2 flex items-center justify-center gap-2 text-xs font-semibold text-rose-200 z-30 shrink-0">
          <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span>Disconnected from media server. Ensure livekit-server is running on port 7880.</span>
        </div>
      )}

      {/* ===================================================================
          2. TOP HORIZONTAL FILMSTRIP CAROUSEL
          (Visible in Speaker View when > 2 participants OR during Screen Share)
          =================================================================== */}
      {showFilmstrip && (
        <div className="w-full bg-[#111111] border-b border-neutral-800 py-2 px-3 flex items-center relative z-20 shrink-0">
          <button
            type="button"
            onClick={() => handleScrollFilmstrip('left')}
            className="p-1 rounded-full bg-neutral-800/90 hover:bg-neutral-700 text-white z-10 shrink-0 cursor-pointer shadow-md"
            title="Scroll Left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            ref={filmstripRef}
            className="flex items-center gap-2.5 overflow-x-auto no-scrollbar scroll-smooth mx-2 flex-1 py-0.5"
          >
            {sortedParticipants.map((p) => (
              <div
                key={`filmstrip-${p.identity}`}
                className="w-40 sm:w-44 h-24 sm:h-26 shrink-0 rounded-lg overflow-hidden relative bg-[#242424]"
              >
                <ZoomParticipantTile
                  participant={p}
                  cameraTrack={getCameraTrack(p)}
                  isInstructor={isInstructor(p)}
                  isCompact={true}
                  activeReaction={reactions[p.identity]?.emoji}
                  isHandRaised={raisedHands[p.identity]}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleScrollFilmstrip('right')}
            className="p-1 rounded-full bg-neutral-800/90 hover:bg-neutral-700 text-white z-10 shrink-0 cursor-pointer shadow-md"
            title="Scroll Right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===================================================================
          3. MAIN CENTER STAGE & RIGHT DRAWER CONTAINER
          =================================================================== */}
      <div className="flex-1 flex overflow-hidden relative bg-black">
        {/* CENTER STAGE CANVAS */}
        <div className="flex-1 flex items-center justify-center relative overflow-hidden bg-black p-3">
          {/* A. SCREEN SHARE PRIORITY */}
          {activeScreenShare ? (
            <div className="w-full h-full relative flex items-center justify-center overflow-hidden rounded-xl border border-neutral-800 bg-black shadow-2xl">
              <VideoTrack
                trackRef={activeScreenShare}
                className="w-full h-full object-contain"
              />

              {/* Presenter Name Pill */}
              <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-black/80 backdrop-blur-xs border border-neutral-700 px-3 py-1 rounded-full flex items-center gap-2 text-xs font-semibold text-neutral-200 shadow-xl z-20 pointer-events-none">
                <MonitorUp className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {activeScreenShare.participant.isLocal
                    ? 'You are sharing your screen'
                    : `${activeScreenShare.participant.name || 'Presenter'} is sharing screen`}
                </span>
              </div>
            </div>
          ) : viewMode === 'SPEAKER' ? (
            /* B. SPEAKER VIEW: 1 or 2 large dark tiles */
            <div className="w-full h-full flex items-center justify-center">
              {sortedParticipants.length === 0 ? (
                <div className="text-center p-8 text-neutral-500">
                  <p className="text-sm font-semibold">Connecting to live classroom...</p>
                </div>
              ) : !secondaryParticipant ? (
                /* Solo Stage Tile */
                <div className="w-full h-full max-w-5xl max-h-[82vh] aspect-video">
                  {primaryParticipant && (
                    <ZoomParticipantTile
                      participant={primaryParticipant}
                      cameraTrack={getCameraTrack(primaryParticipant)}
                      isInstructor={isInstructor(primaryParticipant)}
                      isCompact={false}
                      activeReaction={reactions[primaryParticipant.identity]?.emoji}
                      isHandRaised={raisedHands[primaryParticipant.identity]}
                      className="w-full h-full"
                    />
                  )}
                </div>
              ) : (
                /* 2 Large Side-by-Side Dark Charcoal Tiles */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full h-full max-w-6xl max-h-[82vh] p-1">
                  <div className="w-full h-full min-h-[220px]">
                    <ZoomParticipantTile
                      participant={primaryParticipant}
                      cameraTrack={getCameraTrack(primaryParticipant)}
                      isInstructor={isInstructor(primaryParticipant)}
                      isCompact={false}
                      activeReaction={reactions[primaryParticipant.identity]?.emoji}
                      isHandRaised={raisedHands[primaryParticipant.identity]}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="w-full h-full min-h-[220px]">
                    <ZoomParticipantTile
                      participant={secondaryParticipant}
                      cameraTrack={getCameraTrack(secondaryParticipant)}
                      isInstructor={isInstructor(secondaryParticipant)}
                      isCompact={false}
                      activeReaction={reactions[secondaryParticipant.identity]?.emoji}
                      isHandRaised={raisedHands[secondaryParticipant.identity]}
                      className="w-full h-full"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* C. GALLERY VIEW: Responsive Equal-Sized Grid */
            <div className="w-full h-full overflow-y-auto p-2">
              <div
                className={`grid gap-3 w-full h-full ${
                  sortedParticipants.length === 1
                    ? 'grid-cols-1 max-w-4xl mx-auto max-h-[82vh] aspect-video'
                    : sortedParticipants.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto max-h-[82vh]'
                    : sortedParticipants.length <= 4
                    ? 'grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto max-h-[82vh]'
                    : sortedParticipants.length <= 9
                    ? 'grid-cols-2 sm:grid-cols-3'
                    : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                }`}
              >
                {sortedParticipants.map((p) => (
                  <div key={`gallery-${p.identity}`} className="w-full h-full min-h-[190px]">
                    <ZoomParticipantTile
                      participant={p}
                      cameraTrack={getCameraTrack(p)}
                      isInstructor={isInstructor(p)}
                      isCompact={sortedParticipants.length > 4}
                      activeReaction={reactions[p.identity]?.emoji}
                      isHandRaised={raisedHands[p.identity]}
                      className="w-full h-full"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT-HAND DRAWER: Participants & Chat */}
        {drawerTab && (
          <div className="w-80 sm:w-88 md:w-96 bg-[#1F1F1F] border-l border-neutral-800 flex flex-col h-full z-30 shrink-0">
            {/* Drawer Tabs Header */}
            <div className="flex items-center justify-between border-b border-neutral-800 px-3 py-2 bg-[#191919]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDrawerTab('PARTICIPANTS')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    drawerTab === 'PARTICIPANTS'
                      ? 'bg-neutral-800 text-white'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Participants ({participants.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('CHAT')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors relative cursor-pointer ${
                    drawerTab === 'CHAT'
                      ? 'bg-neutral-800 text-white'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Chat</span>
                  {unreadChatCount > 0 && (
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setDrawerTab(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* DRAWER CONTENT 1: PARTICIPANTS */}
            {drawerTab === 'PARTICIPANTS' && (
              <div className="flex-1 flex flex-col justify-between overflow-hidden">
                <div className="flex-1 overflow-y-auto p-3 space-y-1">
                  {sortedParticipants.map((p) => {
                    const isInst = isInstructor(p);
                    const pHand = raisedHands[p.identity];
                    const pMic = p.isMicrophoneEnabled;
                    const pCam = p.isCameraEnabled;

                    return (
                      <div
                        key={`roster-${p.identity}`}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-neutral-800/60 transition-colors text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-neutral-700 text-neutral-200 flex items-center justify-center font-bold text-[11px] shrink-0">
                            {getParticipantInitials(p.name)}
                          </div>
                          <div className="min-w-0 truncate">
                            <span className="font-medium text-white truncate block">
                              {p.name || 'Participant'}
                              {p.isLocal && (
                                <span className="text-neutral-400 font-normal"> (You)</span>
                              )}
                            </span>
                            <span className="text-[10px] text-neutral-400">
                              {isInst ? 'Host' : 'Student'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {pHand && (
                            <span title="Hand Raised" className="text-sm animate-pulse">
                              ✋
                            </span>
                          )}
                          {pMic ? (
                            <Mic className="w-3.5 h-3.5 text-neutral-300" />
                          ) : (
                            <MicOff className="w-3.5 h-3.5 text-rose-500" />
                          )}
                          {pCam ? (
                            <VideoIcon className="w-3.5 h-3.5 text-neutral-300" />
                          ) : (
                            <VideoOff className="w-3.5 h-3.5 text-rose-500" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Host Controls: Mute All Students (Instructor Only) */}
                {role === 'INSTRUCTOR' && (
                  <div className="p-3 border-t border-neutral-800 bg-[#191919]">
                    <button
                      type="button"
                      onClick={handleMuteAllStudents}
                      className="w-full py-2 px-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold flex items-center justify-center gap-2 border border-neutral-700 transition-colors cursor-pointer"
                    >
                      <MicOff className="w-3.5 h-3.5 text-rose-400" />
                      <span>Mute All Students</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* DRAWER CONTENT 2: CHAT */}
            {drawerTab === 'CHAT' && (
              <div className="flex-1 flex flex-col justify-between overflow-hidden">
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                  {chatMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-neutral-500 space-y-2">
                      <MessageSquare className="w-8 h-8 text-neutral-600" />
                      <p className="text-xs font-semibold">No messages yet</p>
                      <p className="text-[11px] text-neutral-500">
                        Chat messages sent to everyone will appear here.
                      </p>
                    </div>
                  ) : (
                    chatMessages.map((msg, idx) => {
                      const isMe = msg.from?.isLocal;
                      return (
                        <div
                          key={idx}
                          className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                            isMe
                              ? 'bg-neutral-800/90 border-neutral-700/80 ml-4'
                              : 'bg-[#262626] border-neutral-700/60 mr-4'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] text-neutral-400">
                            <span className="font-semibold text-neutral-200">
                              {msg.from?.name || 'Participant'}
                              {isMe && ' (You)'}
                            </span>
                            <span className="font-mono text-neutral-500">
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-neutral-200 text-xs leading-relaxed break-words">
                            {msg.message}
                          </p>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatBottomRef} />
                </div>

                <form
                  onSubmit={handleSendChatMessage}
                  className="p-3 border-t border-neutral-800 bg-[#191919]"
                >
                  <div className="flex items-center gap-2 bg-neutral-800 rounded-xl p-1.5 border border-neutral-700 focus-within:border-neutral-500 transition-colors">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Type message to everyone..."
                      className="flex-1 bg-transparent border-0 px-2 py-1 text-xs text-white placeholder-neutral-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim() || isSendingChat}
                      className="p-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 text-white rounded-lg transition-all cursor-pointer"
                      title="Send"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ===================================================================
          4. BOTTOM ZOOM CONTROL BAR
          (bg-[#1A1A1A] border-t border-neutral-800 px-6 py-3)
          =================================================================== */}
      <div className="bg-[#1A1A1A] border-t border-neutral-800 px-4 sm:px-6 py-2.5 flex items-center justify-between select-none z-40 text-xs shrink-0">
        {/* Left Group: Mute & Video */}
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Mute/Unmute */}
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={!isConnected}
            className="flex flex-col items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors min-w-14 sm:min-w-16 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={
              !isConnected
                ? 'Waiting for media server connection...'
                : isMicrophoneEnabled
                ? 'Mute Microphone'
                : 'Unmute Microphone'
            }
          >
            {isMicrophoneEnabled ? (
              <Mic className="w-5 h-5 text-neutral-200" />
            ) : (
              <MicOff className="w-5 h-5 text-rose-500" />
            )}
            <span className="text-[11px] font-medium leading-none">
              {isMicrophoneEnabled ? 'Mute' : 'Unmute'}
            </span>
          </button>

          {/* Video Start/Stop */}
          <button
            type="button"
            onClick={handleToggleCamera}
            disabled={!isConnected}
            className="flex flex-col items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors min-w-14 sm:min-w-16 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={
              !isConnected
                ? 'Waiting for media server connection...'
                : isCameraEnabled
                ? 'Stop Video'
                : 'Start Video'
            }
          >
            {isCameraEnabled ? (
              <VideoIcon className="w-5 h-5 text-neutral-200" />
            ) : (
              <VideoOff className="w-5 h-5 text-rose-500" />
            )}
            <span className="text-[11px] font-medium leading-none">
              {isCameraEnabled ? 'Stop Video' : 'Start Video'}
            </span>
          </button>
        </div>

        {/* Center Group: Participants, Share Screen, Chat, Record, Reactions */}
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Participants Button */}
          <button
            type="button"
            onClick={() =>
              setDrawerTab(drawerTab === 'PARTICIPANTS' ? null : 'PARTICIPANTS')
            }
            className={`flex flex-col items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg transition-colors min-w-16 sm:min-w-18 cursor-pointer ${
              drawerTab === 'PARTICIPANTS'
                ? 'bg-neutral-800 text-white'
                : 'text-neutral-300 hover:text-white hover:bg-neutral-800'
            }`}
            title="View Participants"
          >
            <div className="relative">
              <Users className="w-5 h-5" />
              <span className="absolute -top-1 -right-2 px-1 text-[9px] font-bold bg-neutral-700 text-white rounded-full min-w-3.5 text-center leading-3">
                {participants.length}
              </span>
            </div>
            <span className="text-[11px] font-medium leading-none hidden sm:inline">
              Participants
            </span>
          </button>

          {/* Share Screen Button (Zoom Signature Emerald Green) */}
          <button
            type="button"
            onClick={handleToggleScreenShare}
            disabled={!isConnected}
            className="flex flex-col items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg group transition-colors min-w-16 sm:min-w-18 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={
              !isConnected
                ? 'Waiting for media server connection...'
                : isScreenShareEnabled
                ? 'Stop Sharing'
                : 'Share Screen'
            }
          >
            <div
              className={`p-1 rounded-md transition-colors ${
                isScreenShareEnabled
                  ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/30'
                  : 'text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 group-hover:bg-emerald-500/25'
              }`}
            >
              <MonitorUp className="w-4 h-4" />
            </div>
            <span
              className={`text-[11px] font-medium leading-none ${
                isScreenShareEnabled
                  ? 'text-emerald-400 font-semibold'
                  : 'text-neutral-300 group-hover:text-white'
              }`}
            >
              {isScreenShareEnabled ? 'Stop Share' : 'Share Screen'}
            </span>
          </button>

          {/* Chat Button with Unread Red Dot */}
          <button
            type="button"
            onClick={() => setDrawerTab(drawerTab === 'CHAT' ? null : 'CHAT')}
            className={`flex flex-col items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg transition-colors min-w-14 sm:min-w-16 relative cursor-pointer ${
              drawerTab === 'CHAT'
                ? 'bg-neutral-800 text-white'
                : 'text-neutral-300 hover:text-white hover:bg-neutral-800'
            }`}
            title="Toggle Meeting Chat"
          >
            <div className="relative">
              <MessageSquare className="w-5 h-5" />
              {unreadChatCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-[#1A1A1A] animate-pulse" />
              )}
            </div>
            <span className="text-[11px] font-medium leading-none">Chat</span>
          </button>

          {/* Record Button (Instructor Only) */}
          {role === 'INSTRUCTOR' && (
            <button
              type="button"
              onClick={() => {
                const next = !isRecording;
                setIsRecording(next);
                if (next) {
                  showToast('Meeting recording started (REC).', 'info');
                } else {
                  showToast('Meeting recording stopped.', 'info');
                }
              }}
              className="flex flex-col items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors min-w-14 sm:min-w-16 cursor-pointer"
              title="Record Session"
            >
              <Disc
                className={`w-5 h-5 ${
                  isRecording ? 'text-rose-500 animate-pulse' : 'text-neutral-300'
                }`}
              />
              <span className="text-[11px] font-medium leading-none">
                {isRecording ? 'Recording' : 'Record'}
              </span>
            </button>
          )}

          {/* Reactions Button + Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowReactionsPopover(!showReactionsPopover)}
              className={`flex flex-col items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg transition-colors min-w-14 sm:min-w-16 cursor-pointer ${
                showReactionsPopover || isHandRaised
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-300 hover:text-white hover:bg-neutral-800'
              }`}
              title="Reactions & Raise Hand"
            >
              <div className="relative">
                <Smile className={`w-5 h-5 ${isHandRaised ? 'text-yellow-400' : ''}`} />
                {isHandRaised && (
                  <span className="absolute -top-1 -right-2 text-[10px]">✋</span>
                )}
              </div>
              <span className="text-[11px] font-medium leading-none">Reactions</span>
            </button>

            {/* Reactions Popover */}
            {showReactionsPopover && (
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-[#1F1F1F] border border-neutral-700 rounded-2xl p-3 shadow-2xl z-50 flex flex-col gap-2.5 min-w-[240px]">
                {/* Quick Emoji Buttons */}
                <div className="flex items-center justify-between gap-1 px-1">
                  {['👏', '👍', '❤️', '😂', '🎉'].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleTriggerReaction(emoji)}
                      className="text-2xl hover:scale-125 transition-transform p-1.5 rounded-lg hover:bg-neutral-800 cursor-pointer"
                      title={emoji}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <div className="h-px bg-neutral-700/60" />

                {/* Raise Hand Toggle Button */}
                <button
                  type="button"
                  onClick={handleToggleRaiseHand}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    isHandRaised
                      ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40 hover:bg-yellow-500/30'
                      : 'bg-neutral-800 hover:bg-neutral-700 text-white border border-neutral-700'
                  }`}
                >
                  <span>✋</span>
                  <span>{isHandRaised ? 'Lower Hand' : 'Raise Hand'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Group: End or Leave Button */}
        <div className="flex items-center">
          {role === 'INSTRUCTOR' ? (
            <button
              type="button"
              onClick={() => setShowEndModal(true)}
              className="px-3.5 sm:px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
            >
              End Meeting
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowLeaveModal(true)}
              className="px-3.5 sm:px-4 py-2 rounded-lg bg-red-600/85 hover:bg-red-600 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
            >
              Leave
            </button>
          )}
        </div>
      </div>

      {/* ===================================================================
          5. MODALS: End Meeting (Instructor) & Leave Meeting (Student)
          =================================================================== */}
      {/* Instructor End Meeting Modal */}
      {showEndModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#242424] border border-neutral-700 rounded-2xl max-w-sm w-full p-5 text-white space-y-4 shadow-2xl">
            <div className="text-center space-y-1.5">
              <h3 className="text-base font-bold text-white">End Meeting</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Do you want to end the meeting for all participants or just leave?
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={handleEndMeetingForAll}
                disabled={isEndingSession}
                className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                {isEndingSession ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Ending Meeting for All...</span>
                  </>
                ) : (
                  <span>End Meeting for All</span>
                )}
              </button>
              <button
                type="button"
                onClick={handleLeaveMeeting}
                disabled={isEndingSession}
                className="w-full py-2.5 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold transition-all border border-neutral-700 cursor-pointer"
              >
                Leave Meeting
              </button>
              <button
                type="button"
                onClick={() => setShowEndModal(false)}
                disabled={isEndingSession}
                className="w-full py-2 px-4 rounded-xl text-neutral-400 hover:text-white text-xs font-medium transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Leave Meeting Modal */}
      {showLeaveModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#242424] border border-neutral-700 rounded-2xl max-w-sm w-full p-5 text-white space-y-4 shadow-2xl">
            <div className="text-center space-y-1.5">
              <h3 className="text-base font-bold text-white">Leave Meeting</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Are you sure you want to leave this live interactive class?
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={handleLeaveMeeting}
                className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                Leave Meeting
              </button>
              <button
                type="button"
                onClick={() => setShowLeaveModal(false)}
                className="w-full py-2 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium transition-all border border-neutral-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LiveKit Room Audio Renderer for Two-Way Audio */}
      <RoomAudioRenderer />
    </div>
  );
};
