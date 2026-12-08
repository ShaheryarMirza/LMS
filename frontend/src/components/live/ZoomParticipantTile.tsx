import React, { useState, useEffect } from 'react';
import { Participant, ParticipantEvent } from 'livekit-client';
import {
  useIsSpeaking,
  VideoTrack,
  TrackReference,
  TrackReferenceOrPlaceholder,
  isTrackReference,
} from '@livekit/components-react';
import { Mic, MicOff, User } from 'lucide-react';

export function getParticipantInitials(name?: string | null): string {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export interface ZoomParticipantTileProps {
  participant: Participant;
  cameraTrack?: TrackReferenceOrPlaceholder;
  isInstructor?: boolean;
  isCompact?: boolean;
  activeReaction?: string;
  isHandRaised?: boolean;
  className?: string;
}

export const ZoomParticipantTile: React.FC<ZoomParticipantTileProps> = ({
  participant,
  cameraTrack,
  isInstructor = false,
  isCompact = false,
  activeReaction,
  isHandRaised = false,
  className = '',
}) => {
  const isSpeaking = useIsSpeaking(participant);
  const [isMicOn, setIsMicOn] = useState(participant.isMicrophoneEnabled);
  const [isCamOn, setIsCamOn] = useState(participant.isCameraEnabled);

  useEffect(() => {
    const updateTracks = () => {
      setIsMicOn(participant.isMicrophoneEnabled);
      setIsCamOn(participant.isCameraEnabled);
    };

    updateTracks();

    participant.on(ParticipantEvent.TrackMuted, updateTracks);
    participant.on(ParticipantEvent.TrackUnmuted, updateTracks);
    participant.on(ParticipantEvent.TrackPublished, updateTracks);
    participant.on(ParticipantEvent.TrackUnpublished, updateTracks);

    return () => {
      participant.off(ParticipantEvent.TrackMuted, updateTracks);
      participant.off(ParticipantEvent.TrackUnmuted, updateTracks);
      participant.off(ParticipantEvent.TrackPublished, updateTracks);
      participant.off(ParticipantEvent.TrackUnpublished, updateTracks);
    };
  }, [participant]);

  // Determine display name
  let displayName = participant.name || 'Participant';
  if (participant.metadata) {
    try {
      const meta = JSON.parse(participant.metadata);
      if (meta.fullName) displayName = meta.fullName;
      if (meta.name) displayName = meta.name;
    } catch {
      // fallback
    }
  }

  const initials = getParticipantInitials(displayName);
  const isRealTrack = Boolean(cameraTrack && isTrackReference(cameraTrack));
  const hasLiveVideo =
    isCamOn &&
    isRealTrack &&
    cameraTrack?.publication?.track &&
    !cameraTrack.publication.isMuted;

  return (
    <div
      className={`relative w-full h-full bg-[#242424] rounded-xl overflow-hidden transition-all duration-200 select-none ${
        isSpeaking
          ? 'border-2 border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.4)]'
          : 'border border-[#333333]'
      } ${className}`}
    >
      {/* 1. Video or Avatar Center Canvas */}
      {hasLiveVideo && isTrackReference(cameraTrack!) ? (
        <div className="w-full h-full relative bg-black flex items-center justify-center">
          <VideoTrack
            trackRef={cameraTrack as TrackReference}
            className={`w-full h-full object-cover ${participant.isLocal ? 'scale-x-[-1]' : ''}`}
          />
        </div>
      ) : (
        <div className="w-full h-full bg-[#242424] flex flex-col items-center justify-center relative">
          <div
            className={`rounded-full bg-neutral-700/80 border border-neutral-600/50 text-neutral-200 font-bold flex items-center justify-center shadow-inner ${
              isCompact ? 'w-10 h-10 text-xs' : 'w-20 h-20 sm:w-24 sm:h-24 text-xl sm:text-2xl'
            }`}
          >
            {initials}
          </div>
        </div>
      )}

      {/* 2. Hand Raised Badge (Top-Left) */}
      {isHandRaised && (
        <div className="absolute top-2 left-2 z-30 bg-black/85 border border-yellow-400/80 text-yellow-400 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-lg pointer-events-none animate-pulse">
          <span>✋</span>
          {!isCompact && <span className="text-[10px]">Raised</span>}
        </div>
      )}

      {/* 3. Floating Reaction Badge (Top-Right) */}
      {activeReaction && (
        <div className="absolute top-2 right-2 z-30 animate-bounce text-2xl sm:text-3xl filter drop-shadow-lg pointer-events-none transition-transform">
          {activeReaction}
        </div>
      )}

      {/* 4. Bottom-Left Name Pill & Mic Status */}
      <div className="absolute bottom-2 left-2 z-20 flex items-center gap-1.5 bg-black/75 backdrop-blur-xs px-2 py-0.5 rounded text-white text-xs max-w-[90%] shadow-md pointer-events-none">
        {isMicOn ? (
          isSpeaking ? (
            <Mic className="w-3 h-3 text-emerald-400 animate-pulse shrink-0" />
          ) : (
            <Mic className="w-3 h-3 text-neutral-400 shrink-0" />
          )
        ) : (
          <MicOff className="w-3 h-3 text-rose-500 shrink-0" />
        )}

        <span className="font-medium truncate text-[11px] sm:text-xs leading-tight">
          {displayName}
          {participant.isLocal && <span className="text-neutral-400 font-normal"> (You)</span>}
          {isInstructor && <span className="text-indigo-400 font-semibold"> (Host)</span>}
        </span>
      </div>
    </div>
  );
};
