'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

interface VideoBackgroundProps {
  /** Optional custom video path; defaults to the 1080p web-optimized loop */
  src?: string;
  /** Optional custom poster path extracted from the source video */
  poster?: string;
  /** Overlay darkness tuning; 0.80 keeps bright geometric peaks AA-compliant */
  overlayOpacity?: number;
}

export default function VideoBackground({
  src = '/videos/recruitment-bg-web.mp4',
  poster = '/videos/recruitment-bg-poster.jpg',
  overlayOpacity = 0.82,
}: VideoBackgroundProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [videoUnavailable, setVideoUnavailable] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  // Respect system reduced-motion setting dynamically
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPreference = () => {
      setPrefersReducedMotion(mq.matches);
    };
    syncPreference();
    mq.addEventListener('change', syncPreference);
    return () => mq.removeEventListener('change', syncPreference);
  }, []);

  const isPaused = prefersReducedMotion || userPaused || autoplayBlocked || videoUnavailable;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || videoUnavailable) return;

    if (prefersReducedMotion || userPaused) {
      video.pause();
      return;
    }

    const playAttempt = video.play();
    if (playAttempt && typeof playAttempt.catch === 'function') {
      playAttempt.catch(() => {
        setAutoplayBlocked(true);
      });
    }
  }, [prefersReducedMotion, userPaused, videoUnavailable]);

  const handleTogglePlayback = () => {
    if (videoUnavailable) return;

    const video = videoRef.current;
    if (isPaused) {
      setPrefersReducedMotion(false);
      setAutoplayBlocked(false);
      setUserPaused(false);
      if (video) {
        const playAttempt = video.play();
        if (playAttempt && typeof playAttempt.catch === 'function') {
          playAttempt.catch(() => {
            setAutoplayBlocked(true);
          });
        }
      }
    } else {
      setUserPaused(true);
      if (video) {
        video.pause();
      }
    }
  };

  const showStaticPoster =
    !videoReady || prefersReducedMotion || autoplayBlocked || videoUnavailable;

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050507]"
      >
        {/* Static poster frame shown on load, reduced motion, autoplay block, or video error */}
        <img
          src={poster}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
            showStaticPoster ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Decorative ambient video loop */}
        {!videoUnavailable && (
          <video
            ref={videoRef}
            src={src}
            poster={poster}
            autoPlay={!prefersReducedMotion}
            muted
            loop
            playsInline
            preload="metadata"
            tabIndex={-1}
            aria-hidden="true"
            onLoadedData={() => setVideoReady(true)}
            onCanPlay={() => setVideoReady(true)}
            onError={() => setVideoUnavailable(true)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
              prefersReducedMotion ? 'opacity-0' : 'opacity-100'
            }`}
          />
        )}

        {/* Calibrated dark overlay for WCAG AA contrast across bright geometric frames */}
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: `rgba(6, 7, 10, ${overlayOpacity})`,
            backgroundImage:
              'radial-gradient(ellipse 85% 65% at 20% 10%, rgba(16, 18, 24, 0.35) 0%, rgba(4, 5, 8, 0.55) 100%)',
          }}
        />
      </div>

      {/* Visible keyboard-accessible pause/play control */}
      {!videoUnavailable && (
        <button
          type="button"
          onClick={handleTogglePlayback}
          aria-pressed={isPaused}
          aria-label={isPaused ? 'Play background video' : 'Pause background video'}
          title={isPaused ? 'Play background video' : 'Pause background video'}
          className="fixed bottom-4 right-4 z-20 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B0D11]/90 px-3 py-1.5 text-xs font-medium text-[#F4F4F5] shadow-[0_6px_20px_rgba(0,0,0,0.55)] backdrop-blur-md transition-colors hover:bg-[#171A21] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89B3C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050507]"
        >
          {isPaused ? (
            <>
              <Play className="h-3.5 w-3.5 text-[#C89B3C]" strokeWidth={1.75} aria-hidden="true" />
              <span>Play background</span>
            </>
          ) : (
            <>
              <Pause className="h-3.5 w-3.5 text-[#C89B3C]" strokeWidth={1.75} aria-hidden="true" />
              <span>Pause background</span>
            </>
          )}
        </button>
      )}
    </>
  );
}
