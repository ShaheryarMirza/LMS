import React from 'react';
import { Participant, Track } from 'livekit-client';
import { VideoTrack, TrackReferenceOrPlaceholder, isTrackReference } from '@livekit/components-react';
import { ParticipantTile } from './ParticipantTile';
import { MonitorUp } from 'lucide-react';

interface ParticipantGridProps {
  participants: Participant[];
  tracks: TrackReferenceOrPlaceholder[];
  instructorId?: string;
  className?: string;
}

function checkIsInstructor(p: Participant, instructorId?: string): boolean {
  if (instructorId && p.identity === instructorId) return true;
  if (p.metadata) {
    try {
      const meta = JSON.parse(p.metadata);
      if (meta.isInstructor || meta.role === 'INSTRUCTOR') return true;
    } catch {
      // fallback
    }
  }
  if (p.name && /instructor/i.test(p.name)) return true;
  return false;
}

export const ParticipantGrid: React.FC<ParticipantGridProps> = ({
  participants,
  tracks,
  instructorId,
  className = '',
}) => {
  // Find active screen share track
  const trackRefs = tracks.filter(isTrackReference);
  const screenShareTrack = trackRefs.find(
    (t) =>
      t.source === Track.Source.ScreenShare &&
      t.publication?.track &&
      !t.publication?.isMuted
  );

  // Sort participants: Instructor first, then local participant, then alphabetically
  const sortedParticipants = [...participants].sort((a, b) => {
    const aInst = checkIsInstructor(a, instructorId);
    const bInst = checkIsInstructor(b, instructorId);
    if (aInst && !bInst) return -1;
    if (!aInst && bInst) return 1;
    if (a.isLocal && !b.isLocal) return -1;
    if (!a.isLocal && b.isLocal) return 1;
    return (a.name || '').localeCompare(b.name || '');
  });

  // SCREEN SHARE ACTIVE LAYOUT
  if (screenShareTrack) {
    const presenterName = screenShareTrack.participant.name || 'Presenter';
    const isLocalPresenter = screenShareTrack.participant.isLocal;

    return (
      <div className={`flex-1 flex flex-col lg:flex-row h-full gap-4 p-3 overflow-hidden ${className}`}>
        {/* Main Stage: ~80% Width (Spotlighted Shared Screen) */}
        <div className="flex-1 lg:flex-[4] relative bg-black rounded-3xl overflow-hidden border border-slate-800 flex items-center justify-center min-h-[320px] shadow-2xl">
          <VideoTrack
            trackRef={screenShareTrack}
            className="w-full h-full object-contain"
          />

          {/* Screen Share Information Pill */}
          <div className="absolute top-4 left-4 z-20 flex items-center gap-2 bg-slate-900/80 backdrop-blur-md border border-slate-700/60 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-200 shadow-lg">
            <MonitorUp className="w-4 h-4 text-emerald-400" />
            <span>
              {isLocalPresenter ? 'You are sharing your screen' : `${presenterName} is presenting`}
            </span>
          </div>
        </div>

        {/* Compact Strip / Sidebar of Connected Participants */}
        <div className="lg:w-72 xl:w-80 flex flex-row lg:flex-col gap-3 overflow-y-auto overflow-x-auto p-1 shrink-0">
          {sortedParticipants.map((p) => {
            const camTrack = trackRefs.find(
              (t) => t.participant.identity === p.identity && t.source === Track.Source.Camera
            );

            return (
              <div key={p.identity} className="w-48 lg:w-full shrink-0">
                <ParticipantTile
                  participant={p}
                  cameraTrack={camTrack}
                  isInstructor={checkIsInstructor(p, instructorId)}
                  isCompact={true}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // SCREEN SHARE OFF: GOOGLE MEET / ZOOM STYLE RESPONSIVE GRID
  return (
    <div className={`flex-1 w-full h-full overflow-y-auto p-3 flex items-center justify-center ${className}`}>
      {sortedParticipants.length === 0 ? (
        <div className="text-center p-8 text-slate-500">
          <p className="text-sm font-semibold">Connecting to live room participants...</p>
        </div>
      ) : (
        <div
          className={`grid gap-4 w-full h-full max-h-full ${
            sortedParticipants.length === 1
              ? 'grid-cols-1 max-w-3xl mx-auto'
              : sortedParticipants.length === 2
              ? 'grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {sortedParticipants.map((p) => {
            const camTrack = trackRefs.find(
              (t) => t.participant.identity === p.identity && t.source === Track.Source.Camera
            );

            return (
              <div key={p.identity} className="w-full h-full min-h-[200px] flex items-stretch">
                <ParticipantTile
                  participant={p}
                  cameraTrack={camTrack}
                  isInstructor={checkIsInstructor(p, instructorId)}
                  isCompact={false}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
