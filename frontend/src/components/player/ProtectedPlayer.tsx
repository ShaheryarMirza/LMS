import React, { useEffect, useRef, useState } from 'react';
import videojs from 'video.js';
import 'video.js/dist/video-js.css';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Shield, AlertCircle, Loader2, Maximize2, Minimize2 } from 'lucide-react';

interface ProtectedPlayerProps {
  videoAssetId: string;
  lessonId: string;
  onCompleted?: () => void;
  isTheaterMode?: boolean;
  onToggleTheater?: () => void;
}

export const ProtectedPlayer: React.FC<ProtectedPlayerProps> = ({
  videoAssetId,
  lessonId,
  onCompleted,
  isTheaterMode = false,
  onToggleTheater,
}) => {
  const videoRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const { user } = useAuth();

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [watermarkText, setWatermarkText] = useState<string>('');
  const [watermarkPos, setWatermarkPos] = useState<{ x: number; y: number }>({ x: 20, y: 30 });
  const [isTabBlurred, setIsTabBlurred] = useState<boolean>(false);

  // 1. Fetch Playback Token and Watermark Payload
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      api.get(`/media/playback-token/${videoAssetId}`),
      api.get(`/media/watermark/${videoAssetId}`),
    ])
      .then(([tokenRes, watermarkRes]) => {
        if (!isMounted) return;

        const { playbackToken, manifestUrl } = tokenRes.data.data;
        const watermarkData = watermarkRes.data.data;
        setWatermarkText(`${watermarkData.text} | IP: ${watermarkData.ip}`);

        if (videoRef.current) {
          const videoElement = document.createElement('video-js');
          videoElement.classList.add('vjs-big-play-centered', 'vjs-fluid', 'rounded-lg', 'overflow-hidden');
          videoRef.current.appendChild(videoElement);

          const player = (playerRef.current = videojs(videoElement, {
            controls: true,
            autoplay: false,
            preload: 'auto',
            fluid: true,
            sources: [
              {
                src: manifestUrl,
                type: 'application/x-mpegURL',
              },
            ],
            html5: {
              vhs: {
                withCredentials: true,
                overrideNative: true,
              },
            },
          }));

          const vjsAny = videojs as any;
          if (vjsAny.Vhs && vjsAny.Vhs.xhr) {
            vjsAny.Vhs.xhr.beforeRequest = (options: any) => {
              if (options.uri.includes('/media/keys/')) {
                options.headers = options.headers || {};
                options.headers.Authorization = `Bearer ${playbackToken}`;
                if (!options.uri.includes('token=')) {
                  options.uri += (options.uri.includes('?') ? '&' : '?') + `token=${playbackToken}`;
                }
              }
              return options;
            };
          }

          player.on('ready', () => {
            setLoading(false);
          });
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Error initializing playback:', err);
        setError(err.response?.data?.message || 'Failed to load video stream or playback token.');
        setLoading(false);
      });

    return () => {
      isMounted = false;
      if (playerRef.current) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [videoAssetId]);

  // 2. Periodic 10-Second Heartbeat Pings to Server Anti-Skip Engine
  useEffect(() => {
    const heartbeatInterval = setInterval(async () => {
      if (!playerRef.current || playerRef.current.paused()) return;

      const currentTime = playerRef.current.currentTime();
      const duration = playerRef.current.duration();

      if (currentTime > 0 && duration > 0) {
        try {
          const res = await api.post('/media/progress', {
            lessonId,
            currentTime,
            duration,
          });
          if (res.data.data?.completed && onCompleted) {
            onCompleted();
          }
        } catch (err: any) {
          console.warn('[Heartbeat Error]:', err.response?.data?.message || err);
        }
      }
    }, 10000);

    return () => clearInterval(heartbeatInterval);
  }, [lessonId, onCompleted]);

  // 3. Tab Blur / Switch Detection: Pause & Frame Blur Overlay
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsTabBlurred(true);
        if (playerRef.current && !playerRef.current.paused()) {
          playerRef.current.pause();
        }
      } else {
        setIsTabBlurred(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', () => {
      setIsTabBlurred(true);
      if (playerRef.current && !playerRef.current.paused()) {
        playerRef.current.pause();
      }
    });
    window.addEventListener('focus', () => setIsTabBlurred(false));

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // 4. Dynamic Forensic Watermark Coordinate Randomizer
  useEffect(() => {
    const interval = setInterval(() => {
      const containerWidth = videoRef.current?.offsetWidth || 640;
      const containerHeight = videoRef.current?.offsetHeight || 360;

      const newX = Math.floor(Math.random() * Math.max(100, containerWidth - 250)) + 20;
      const newY = Math.floor(Math.random() * Math.max(50, containerHeight - 60)) + 30;

      setWatermarkPos({ x: Math.max(10, newX), y: Math.max(10, newY) });
    }, 5500);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className={`relative w-full bg-slate-950 rounded-2xl overflow-hidden shadow-xl border border-slate-800 transition-all duration-300 ${
      isTheaterMode ? 'ring-2 ring-indigo-500/50' : ''
    }`}>
      {/* Security Status Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800 text-xs text-slate-400">
        <div className="flex items-center gap-2 font-medium text-emerald-400">
          <Shield className="w-3.5 h-3.5 shrink-0" />
          <span>AES-128 Encrypted DRM Stream + Active Forensic Tracking</span>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="text-slate-500 font-mono text-[11px] hidden sm:block">
            Session: {user?.id.slice(0, 8)}
          </div>
          {onToggleTheater && (
            <button
              onClick={onToggleTheater}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all border border-slate-700"
              title="Toggle Theater Mode"
            >
              {isTheaterMode ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Exit Theater</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Theater Mode</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {loading && (
        <div className="aspect-video w-full flex flex-col items-center justify-center bg-slate-900 text-slate-400 gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          <span className="text-sm font-medium">Acquiring DRM decryption keys...</span>
        </div>
      )}

      {error && (
        <div className="aspect-video w-full flex flex-col items-center justify-center bg-slate-900 text-rose-400 p-6 text-center gap-2">
          <AlertCircle className="w-10 h-10 text-rose-500" />
          <p className="font-semibold text-base">{error}</p>
          <p className="text-xs text-slate-400">Make sure you are enrolled in this course to access stream keys.</p>
        </div>
      )}

      {/* Video.js Container with Tab Blur & Forensic Watermark */}
      <div
        className={`relative aspect-video w-full ${loading || error ? 'hidden' : 'block'} ${
          isTabBlurred ? 'filter blur-md transition-all duration-300' : ''
        }`}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div ref={videoRef} className="w-full h-full" />

        {/* Tab Blur Security Overlay */}
        {isTabBlurred && (
          <div className="absolute inset-0 z-40 bg-slate-950/90 backdrop-blur-xl flex flex-col items-center justify-center text-white p-6 text-center space-y-3">
            <AlertCircle className="w-12 h-12 text-amber-400 animate-bounce" />
            <h3 className="text-lg font-extrabold">Playback Security Lock</h3>
            <p className="text-xs text-slate-300 max-w-sm">
              Browser tab focus lost. Video stream is automatically paused and blurred to prevent unauthorized recording. Return focus to resume.
            </p>
          </div>
        )}

        {/* Dynamic Forensic Watermark Layer */}
        {watermarkText && (
          <div
            className="absolute z-30 pointer-events-none select-none transition-all duration-1000 ease-in-out font-mono font-bold text-[11px] tracking-wider px-3 py-1 rounded-lg bg-black/50 text-slate-300/80 border border-slate-500/30 backdrop-blur-xs shadow-lg"
            style={{
              left: `${watermarkPos.x}px`,
              top: `${watermarkPos.y}px`,
              opacity: 0.45,
            }}
          >
            {watermarkText}
          </div>
        )}
      </div>
    </div>
  );
};

