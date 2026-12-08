'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { useBackground } from '@/context/BackgroundContext';

export interface SidebarVideoBackgroundProps {
  src?: string;
  poster?: string;
}

/**
 * Decorative hexagon video layer anchored inside a sidebar frame.
 * Syncs with BackgroundContext (Play/Pause & reduced-motion) and adapts tint per theme.
 */
export default function SidebarVideoBackground({
  src = '/videos/sidebar-hex-bg.mp4',
  poster = '/videos/sidebar-hex-poster.jpg',
}: SidebarVideoBackgroundProps) {
  const { isDark } = useTheme();
  const {
    isEffectivelyPaused,
    forcePosterMode,
    autoplayBlocked,
    setAutoplayBlocked,
  } = useBackground();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || videoFailed) return;

    if (isEffectivelyPaused) {
      video.pause();
      return;
    }

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setAutoplayBlocked(true);
      });
    }
  }, [isEffectivelyPaused, videoFailed, setAutoplayBlocked]);

  const showPoster =
    (!videoReady || forcePosterMode || isEffectivelyPaused || videoFailed) && !posterFailed;

  const mediaFilter = isDark
    ? 'brightness(0.68) contrast(1.24) saturate(0.22)'
    : 'brightness(1.03) contrast(1.06) saturate(0.72)';

  return (
    <div
      aria-hidden="true"
      data-testid="sidebar-hex-background"
      className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden bg-[var(--chrome-surface,#090B0F)]"
    >
      {!posterFailed && (
        <img
          src={poster}
          alt=""
          aria-hidden="true"
          onError={() => setPosterFailed(true)}
          style={{ filter: mediaFilter }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            showPoster ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {!videoFailed && (
        <video
          ref={videoRef}
          src={src}
          poster={posterFailed ? undefined : poster}
          autoPlay={!isEffectivelyPaused}
          muted
          loop
          playsInline
          preload="metadata"
          tabIndex={-1}
          aria-hidden="true"
          onLoadedData={() => setVideoReady(true)}
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
          style={{ filter: mediaFilter }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            forcePosterMode || autoplayBlocked || isEffectivelyPaused ? 'opacity-0' : 'opacity-100'
          }`}
        />
      )}

      {/* Tint overlay applied only to decorative background layer */}
      <div
        className="absolute inset-0 transition-colors duration-200"
        style={
          isDark
            ? {
                background:
                  'linear-gradient(180deg, rgba(10, 12, 17, 0.76) 0%, rgba(12, 14, 20, 0.71) 50%, rgba(9, 11, 16, 0.78) 100%)',
              }
            : {
                background:
                  'linear-gradient(180deg, rgba(248, 250, 252, 0.72) 0%, rgba(246, 248, 251, 0.66) 50%, rgba(244, 247, 250, 0.74) 100%)',
              }
        }
      />
    </div>
  );
}
