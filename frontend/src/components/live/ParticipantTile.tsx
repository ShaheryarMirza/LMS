import React, { useState, useEffect } from 'react';
import { Participant, ParticipantEvent } from 'livekit-client';
import { useIsSpeaking, VideoTrack, TrackReference, TrackReferenceOrPlaceholder, isTrackReference } from '@livekit/components-react';
import { Mic, MicOff } from 'lucide-react';

export function getInitials(name?: string | null): string {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface ParticipantTileProps {
  participant: Participant;
  cameraTrack?: TrackReferenceOrPlaceholder;
  isInstructor?: boolean;
  isCompact?: boolean;
}

export const ParticipantTile: React.FC<ParticipantTileProps> = ({
  participant,
  cameraTrack,
  isInstructor = false,
  isCompact = false,
}) => {
  const isSpeaking = useIsSpeaking(participant);
  const [isMuted, setIsMuted] = useState(!participant.isMicrophoneEnabled);
  const [isCamEnabled, setIsCamEnabled] = useState(participant.isCameraEnabled);

  useEffect(() => {
    const updateState = () => {
      setIsMuted(!participant.isMicrophoneEnabled);
      setIsCamEnabled(participant.isCameraEnabled);
    };

    updateState();

    participant.on(ParticipantEvent.TrackMuted, updateState);
    participant.on(ParticipantEvent.TrackUnmuted, updateState);
    participant.on(ParticipantEvent.TrackPublished, updateState);
    participant.on(ParticipantEvent.TrackUnpublished, updateState);

    return () => {
      participant.off(ParticipantEvent.TrackMuted, updateState);
      participant.off(ParticipantEvent.TrackUnmuted, updateState);
      participant.off(ParticipantEvent.TrackPublished, updateState);
      participant.off(ParticipantEvent.TrackUnpublished, updateState);
    };
  }, [participant]);

  // Determine display name and role
  let role = isInstructor ? 'INSTRUCTOR' : 'STUDENT';
  let displayName = participant.name || 'Participant';

  if (participant.metadata) {
    try {
      const meta = JSON.parse(participant.metadata);
      if (meta.role) role = meta.role;
      if (meta.fullName) displayName = meta.fullName;
      if (meta.isInstructor) isInstructor = true;
    } catch {
      // Fallback to defaults
    }
  }

  const initials = getInitials(displayName);
  const isRealTrack = Boolean(cameraTrack && isTrackReference(cameraTrack));
  const hasLiveVideo =
    isCamEnabled &&
    isRealTrack &&
    cameraTrack?.publication?.track &&
    !cameraTrack.publication.isMuted;

  return (
    <div
      className={`relative w-full h-full rounded-2xl overflow-hidden transition-all duration-300 ${
        isSpeaking
          ? 'ring-2 ring-emerald-500 shadow-xl shadow-emerald-500/20'
          : 'ring-1 ring-slate-800'
      } ${isCompact ? 'min-h-[140px] aspect-video' : 'min-h-[220px] aspect-video sm:aspect-auto'}`}
    >
      {hasLiveVideo && isTrackReference(cameraTrack!) ? (
        /* Video Track Mode */
        <div className="w-full h-full relative bg-slate-950 flex items-center justify-center">
          <VideoTrack
            trackRef={cameraTrack as TrackReference}
            className={`w-full h-full object-cover ${participant.isLocal ? 'scale-x-[-1]' : ''}`}
          />

          {/* Bottom-Left Name Pill */}
          <div className="absolute bottom-2.5 left-2.5 z-20 flex items-center gap-1.5 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-xl border border-slate-700/60 text-xs shadow-md max-w-[90%]">
            <span className="font-bold text-white truncate text-[11px] sm:text-xs">
              {displayName}
            </span>
            {participant.isLocal && (
              <span className="text-[10px] text-slate-400 font-normal shrink-0">(You)</span>
            )}
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shrink-0 ${
                isInstructor
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-700 text-slate-300'
              }`}
            >
              {role}
            </span>
            <span className="shrink-0 ml-0.5">
              {isMuted ? (
                <MicOff className="w-3 h-3 text-rose-400" />
              ) : (
                <Mic
                  className={`w-3 h-3 ${
                    isSpeaking ? 'text-emerald-400 animate-pulse' : 'text-slate-400'
                  }`}
                />
              )}
            </span>
          </div>
        </div>
      ) : (
        /* Google Meet / Zoom Style Circular Avatar Mode */
        <div
          className={`w-full h-full bg-slate-900/95 flex flex-col items-center justify-center select-none relative ${
            isCompact ? 'p-3' : 'p-6'
          }`}
        >
          {/* Avatar Container with Speaking Pulse Ring */}
          <div className="relative flex items-center justify-center">
            {isSpeaking && (
              <span className="absolute -inset-2.5 rounded-full border-2 border-emerald-400 animate-ping opacity-75 pointer-events-none" />
            )}

            <div
              className={`relative flex items-center justify-center rounded-full font-black transition-all duration-300 shadow-xl ${
                isCompact ? 'w-14 h-14 text-base' : 'w-22 h-22 text-2xl sm:text-3xl'
              } ${
                isSpeaking
                  ? 'ring-4 ring-emerald-400 bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-emerald-500/30'
                  : isInstructor
                  ? 'ring-2 ring-indigo-400/40 bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 text-white'
                  : 'ring-1 ring-slate-700 bg-gradient-to-br from-slate-800 via-slate-850 to-slate-900 text-slate-200'
              }`}
            >
              {initials}
            </div>

            {/* Mic Indicator Badge */}
            <div
              className={`absolute bottom-0 right-0 p-1.5 rounded-full border shadow-md transition-colors ${
                isMuted
                  ? 'bg-rose-950/95 border-rose-500/60 text-rose-400'
                  : isSpeaking
                  ? 'bg-emerald-500 border-emerald-400 text-white animate-pulse'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {isMuted ? (
                <MicOff className={isCompact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
              ) : (
                <Mic className={isCompact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
              )}
            </div>
          </div>

          {/* Participant Info */}
          <div className={`text-center space-y-1 max-w-[90%] ${isCompact ? 'mt-2' : 'mt-4'}`}>
            <div className="font-bold text-xs sm:text-sm text-white truncate flex items-center justify-center gap-1">
              <span className="truncate">{displayName}</span>
              {participant.isLocal && (
                <span className="text-[11px] text-slate-400 font-normal shrink-0">(You)</span>
              )}
            </div>

            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                  isInstructor
                    ? 'bg-indigo-950/80 text-indigo-300 border border-indigo-500/40'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}
              >
                {role}
              </span>

              {isSpeaking && (
                <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                  Speaking
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
