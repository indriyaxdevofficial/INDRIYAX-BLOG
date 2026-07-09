import React, { useEffect, useState } from 'react';
import { Lock, AlertTriangle, X, Loader2 } from 'lucide-react';
import { coursesService } from './coursesService';
import { getErrorMessage, getErrorStatus } from '../../utils/apiMessage';

const ACCENT = '#0C6E72';

/**
 * LecturePlayer — gated, watermarked video player.
 *
 * Fetches GET /api/v1/courses/lectures/:lectureId/player (the ONLY endpoint
 * that returns video access). Renders the YouTube embed in an <iframe> with a
 * dynamic watermark overlay (fullName / email / userId) as the anti-piracy
 * deterrent — the identity is returned WITH the video by design.
 *
 * Props:
 *   lectureId  string   the lecture to play. Required.
 *   onClose    fn       optional — renders a close button (modal usage).
 *
 * Error handling (distinct):
 *   401 → "log in to watch"   403 → "enrol to watch"   404 → "not found"
 */
export default function LecturePlayer({ lectureId, onClose }) {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errStatus, setErrStatus] = useState(null);
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      setErrStatus(null);
      setErrMsg('');
      try {
        const res = await coursesService.getLecturePlayer(lectureId);
        if (!cancelled) setData(res);
      } catch (error) {
        if (cancelled) return;
        setErrStatus(getErrorStatus(error));
        setErrMsg(getErrorMessage(error, 'Could not load this lecture.'));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    if (lectureId) load();
    return () => { cancelled = true; };
  }, [lectureId]);

  return (
    <div className="w-full" style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}>
      <div className="relative w-full rounded-[18px] overflow-hidden bg-black" style={{ aspectRatio: '16/9' }}>
        {/* Loading */}
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/70">
            <Loader2 size={28} className="animate-spin" />
            <span className="text-[13px]">Loading lecture…</span>
          </div>
        )}

        {/* Error states */}
        {!isLoading && errStatus && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
              {errStatus === 403 || errStatus === 401 ? <Lock size={24} className="text-white/80" /> : <AlertTriangle size={24} className="text-white/80" />}
            </div>
            <p className="text-[15px] font-bold text-white mb-1.5">
              {errStatus === 401 ? 'Login required'
                : errStatus === 403 ? 'Enrollment required'
                : 'Lecture unavailable'}
            </p>
            <p className="text-[13px] text-white/60 max-w-[360px] leading-relaxed">{errMsg}</p>
          </div>
        )}

        {/* Player + watermark */}
        {!isLoading && !errStatus && data?.embedUrl && (
          <>
            <iframe
              src={data.embedUrl}
              title={data.title || 'Lecture'}
              className="absolute inset-0 w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
            {/* Watermark overlay — pointer-events-none so it never blocks controls */}
            {data.watermark && (
              <div className="absolute inset-0 pointer-events-none select-none">
                {/* Corner stamp */}
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-black/35 backdrop-blur-sm">
                  <p className="text-[10px] font-semibold text-white/70 leading-tight">{data.watermark.fullName}</p>
                  <p className="text-[9px] text-white/50 leading-tight">{data.watermark.email}</p>
                </div>
                {/* Faint centered diagonal id stamp */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <p
                    className="text-white/[0.07] font-black tracking-wider whitespace-nowrap"
                    style={{ transform: 'rotate(-24deg)', fontSize: 'clamp(14px, 3vw, 28px)' }}
                  >
                    {data.watermark.email} · {data.watermark.userId}
                  </p>
                </div>
                {/* Bottom-left id */}
                <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded bg-black/30">
                  <p className="text-[9px] font-mono text-white/40">ID {data.watermark.userId}</p>
                </div>
              </div>
            )}
          </>
        )}

        {/* Close (modal) */}
        {onClose && (
          <button
            onClick={onClose}
            className="absolute top-3 left-3 z-10 w-8 h-8 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center text-white/80 hover:text-white hover:bg-black/60 transition-colors"
            aria-label="Close player"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Title bar under player */}
      {!isLoading && !errStatus && data && (
        <div className="flex items-center gap-2 mt-3">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: ACCENT }} />
          <p className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText">{data.title}</p>
        </div>
      )}
    </div>
  );
}