'use client';

import React, { useEffect, useState } from 'react';
import {
  animate,
  MotionConfig,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';

/**
 * Wraps application UI so all `motion/react` transitions automatically honor
 * the user's `prefers-reduced-motion` OS accessibility preference.
 */
export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

interface CountUpNumberProps {
  value: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
}

/**
 * Smoothly animates a numeric KPI or score from 0 to `value`.
 */
export function CountUpNumber({
  value,
  suffix = '',
  prefix = '',
  duration = 0.75,
  className = '',
}: CountUpNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const target = Number.isFinite(value) ? Math.round(value) : 0;
  const motionVal = useMotionValue(prefersReducedMotion ? target : 0);
  const [display, setDisplay] = useState<number>(prefersReducedMotion ? target : 0);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplay(target);
      return;
    }
    const controls = animate(motionVal, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [target, duration, prefersReducedMotion, motionVal]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/**
 * Studio dark-glass shimmer skeleton block used while dashboard metrics or cards load.
 */
export function GlassSkeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-xl bg-[#12151B]/90 border border-white/[0.06] glass-shimmer ${className}`}
    />
  );
}

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Interactive cursor-tracking studio spotlight border card.
 */
export function SpotlightCard({
  children,
  className = '',
  onPointerMove,
  ...rest
}: SpotlightCardProps) {
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
    onPointerMove?.(e);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      className={`spotlight-card ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
