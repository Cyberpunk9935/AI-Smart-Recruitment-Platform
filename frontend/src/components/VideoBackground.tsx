'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Pause, Play } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useBackground } from '@/context/BackgroundContext';

interface VideoBackgroundProps {
  src?: string;
  poster?: string;
  darkOverlayOpacity?: number;
  lightOverlayOpacity?: number;
}

export interface VideoBackgroundToggleProps {
  isPaused?: boolean;
  available?: boolean;
  onToggle?: () => void;
  className?: string;
}

/**
 * Accessible Play/Pause control synchronized across all client navigations via BackgroundContext.
 */
export function VideoBackgroundToggle({
  isPaused: controlledPaused,
  available: controlledAvailable,
  onToggle: controlledToggle,
  className = '',
}: VideoBackgroundToggleProps) {
  const {
    isEffectivelyPaused,
    videoAvailable,
    forcePosterMode,
    togglePlayback,
  } = useBackground();

  const available = controlledAvailable !== undefined ? controlledAvailable : videoAvailable;
  const isPaused = controlledPaused !== undefined ? controlledPaused : isEffectivelyPaused;
  const handleToggle = controlledToggle || togglePlayback;

  if (!available) return null;

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={forcePosterMode}
      aria-pressed={isPaused}
      aria-label={
        forcePosterMode
          ? 'Background held still during active assessment'
          : isPaused
            ? 'Play background video'
            : 'Pause background video'
      }
      title={
        forcePosterMode
          ? 'Paused automatically while answering assessment'
          : isPaused
            ? 'Play background video'
            : 'Pause background video'
      }
      data-testid="video-bg-toggle"
      className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-bg)] ${className}`}
    >
      {isPaused ? (
        <>
          <Play className="h-3.5 w-3.5 text-[#C89B3C]" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden sm:inline">Play background</span>
        </>
      ) : (
        <>
          <Pause className="h-3.5 w-3.5 text-[#C89B3C]" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden sm:inline">Pause background</span>
        </>
      )}
    </button>
  );
}

export default function VideoBackground({
  src = '/videos/candidate-dashboard-bg.mp4',
  poster = '/videos/candidate-dashboard-poster.jpg',
  darkOverlayOpacity = 0.54,
  lightOverlayOpacity = 0.58,
}: VideoBackgroundProps) {
  const pathname = usePathname() || '';
  const isExcludedAuthRoute =
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname.startsWith('/login/') ||
    pathname.startsWith('/register/');

  const { isDark } = useTheme();
  const {
    isEffectivelyPaused,
    forcePosterMode,
    autoplayBlocked,
    videoAvailable,
    setAutoplayBlocked,
    setVideoAvailable,
  } = useBackground();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [posterUnavailable, setPosterUnavailable] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (isExcludedAuthRoute) return;
    const video = videoRef.current;
    if (!video || !videoAvailable) return;

    if (isEffectivelyPaused) {
      video.pause();
      return;
    }

    const playAttempt = video.play();
    if (playAttempt && typeof playAttempt.catch === 'function') {
      playAttempt.catch(() => {
        setAutoplayBlocked(true);
      });
    }
  }, [isExcludedAuthRoute, isEffectivelyPaused, videoAvailable, setAutoplayBlocked]);

  if (isExcludedAuthRoute) {
    return null;
  }

  const showStaticPoster =
    (!videoReady || forcePosterMode || isEffectivelyPaused) && !posterUnavailable;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[var(--app-bg)]"
    >
      <div className="relative h-full w-full overflow-hidden">
        {/* Static poster shown on load, reduced motion, unavailable playback, or active assessments */}
        {!posterUnavailable && (
          <img
            src={poster}
            alt=""
            aria-hidden="true"
            onError={() => setPosterUnavailable(true)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
              showStaticPoster ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {/* Single shared decorative muted video loop — persists across client navigation */}
        {videoAvailable && (
          <video
            ref={videoRef}
            src={src}
            poster={posterUnavailable ? undefined : poster}
            autoPlay={!isEffectivelyPaused}
            muted
            loop
            playsInline
            preload="metadata"
            tabIndex={-1}
            aria-hidden="true"
            onLoadedData={() => setVideoReady(true)}
            onCanPlay={() => setVideoReady(true)}
            onError={() => setVideoAvailable(false)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
              forcePosterMode || autoplayBlocked ? 'opacity-0' : 'opacity-100'
            }`}
          />
        )}

        {/* Calibrated overlay: ~54% dark scrim in Dark mode and ~58% warm-white wash in Light mode */}
        <div
          className="absolute inset-0 transition-colors duration-200"
          style={
            isDark
              ? {
                  backgroundColor: `rgba(5, 6, 10, ${darkOverlayOpacity})`,
                }
              : {
                  backgroundColor: `rgba(247, 245, 239, ${lightOverlayOpacity})`,
                }
          }
        />
      </div>
    </div>
  );
}
