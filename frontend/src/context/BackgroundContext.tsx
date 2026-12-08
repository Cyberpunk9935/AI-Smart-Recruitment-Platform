'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

const PAUSED_STORAGE_KEY = 'recruitai_bg_paused';

interface BackgroundContextValue {
  userPaused: boolean;
  isEffectivelyPaused: boolean;
  forcePosterMode: boolean;
  prefersReducedMotion: boolean;
  allowReducedMotionPlay: boolean;
  videoAvailable: boolean;
  autoplayBlocked: boolean;
  togglePlayback: () => void;
  setAutoplayBlocked: (blocked: boolean) => void;
  setVideoAvailable: (available: boolean) => void;
  acquirePosterLock: () => void;
  releasePosterLock: () => void;
}

const BackgroundContext = createContext<BackgroundContextValue>({
  userPaused: false,
  isEffectivelyPaused: false,
  forcePosterMode: false,
  prefersReducedMotion: false,
  allowReducedMotionPlay: false,
  videoAvailable: true,
  autoplayBlocked: false,
  togglePlayback: () => {},
  setAutoplayBlocked: () => {},
  setVideoAvailable: () => {},
  acquirePosterLock: () => {},
  releasePosterLock: () => {},
});

export function BackgroundProvider({ children }: { children: React.ReactNode }) {
  const [userPaused, setUserPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [allowReducedMotionPlay, setAllowReducedMotionPlay] = useState(false);
  const [videoAvailable, setVideoAvailable] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [posterLockCount, setPosterLockCount] = useState(0);

  // Restore saved Play/Pause preference
  useEffect(() => {
    try {
      const saved = localStorage.getItem(PAUSED_STORAGE_KEY);
      if (saved === 'true') {
        setUserPaused(true);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  // Track prefers-reduced-motion live
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const forcePosterMode = posterLockCount > 0;
  const blockedByMotion = prefersReducedMotion && !allowReducedMotionPlay;
  const isEffectivelyPaused =
    forcePosterMode || blockedByMotion || userPaused || autoplayBlocked || !videoAvailable;

  const togglePlayback = useCallback(() => {
    if (!videoAvailable || forcePosterMode) return;
    setAutoplayBlocked(false);

    if (blockedByMotion) {
      setAllowReducedMotionPlay(true);
      setUserPaused(false);
      try {
        localStorage.setItem(PAUSED_STORAGE_KEY, 'false');
      } catch {
        // Ignore
      }
      return;
    }

    setUserPaused((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PAUSED_STORAGE_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, [videoAvailable, forcePosterMode, blockedByMotion]);

  const acquirePosterLock = useCallback(() => {
    setPosterLockCount((c) => c + 1);
  }, []);

  const releasePosterLock = useCallback(() => {
    setPosterLockCount((c) => Math.max(0, c - 1));
  }, []);

  return (
    <BackgroundContext.Provider
      value={{
        userPaused,
        isEffectivelyPaused,
        forcePosterMode,
        prefersReducedMotion,
        allowReducedMotionPlay,
        videoAvailable,
        autoplayBlocked,
        togglePlayback,
        setAutoplayBlocked,
        setVideoAvailable,
        acquirePosterLock,
        releasePosterLock,
      }}
    >
      {children}
    </BackgroundContext.Provider>
  );
}

export function useBackground() {
  return useContext(BackgroundContext);
}

/**
 * Keeps the global background fixed on its still poster while an active assessment is underway.
 */
export function useAssessmentPosterLock(active: boolean) {
  const { acquirePosterLock, releasePosterLock } = useBackground();

  useEffect(() => {
    if (!active) return;
    acquirePosterLock();
    return () => {
      releasePosterLock();
    };
  }, [active, acquirePosterLock, releasePosterLock]);
}
