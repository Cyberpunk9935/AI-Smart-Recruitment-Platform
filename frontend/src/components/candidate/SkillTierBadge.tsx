'use client';

import React from 'react';
import { Award } from 'lucide-react';
import { motion } from 'motion/react';
import { CountUpNumber } from '@/components/ui/MotionPrimitives';

interface SkillTierBadgeProps {
  tier?: string | null;
  score?: number | null;
  size?: 'sm' | 'md' | 'lg';
}

const TIER_STYLES: Record<
  string,
  {
    letter: string;
    qualityLabel: string;
    containerClass: string;
    iconClass: string;
  }
> = {
  TIER_A: {
    letter: 'Tier A',
    qualityLabel: 'Verified Expert',
    containerClass: 'bg-[#11241B]/90 border-[#4CC38A]/50 text-[#6EE7B7]',
    iconClass: 'text-[#4CC38A]',
  },
  TIER_B: {
    letter: 'Tier B',
    qualityLabel: 'Proficient',
    containerClass: 'bg-[#171A11]/90 border-[#C89B3C]/55 text-[#FDE68A]',
    iconClass: 'text-[#C89B3C]',
  },
  TIER_C: {
    letter: 'Tier C',
    qualityLabel: 'Competent',
    containerClass: 'bg-[#1F160E]/90 border-[#F59E0B]/45 text-[#FCD34D]',
    iconClass: 'text-[#F59E0B]',
  },
  TIER_D: {
    letter: 'Tier D',
    qualityLabel: 'Foundational',
    containerClass: 'bg-[#1A1A20]/90 border-white/20 text-[#D4D4D8]',
    iconClass: 'text-[#B4B4BE]',
  },
};

export function deriveTierFromScore(score?: number | null): string | null {
  if (typeof score !== 'number' || Number.isNaN(score)) return null;
  if (score >= 85) return 'TIER_A';
  if (score >= 70) return 'TIER_B';
  if (score >= 50) return 'TIER_C';
  return 'TIER_D';
}

export default function SkillTierBadge({ tier, score, size = 'sm' }: SkillTierBadgeProps) {
  const resolvedTier = tier || deriveTierFromScore(score);
  if (!resolvedTier) return null;

  const meta = TIER_STYLES[resolvedTier] || TIER_STYLES.TIER_D;

  const sizeClass =
    size === 'lg'
      ? 'px-3.5 py-2 text-xs gap-2 rounded-xl'
      : size === 'md'
        ? 'px-2.5 py-1 text-[11px] gap-1.5 rounded-lg'
        : 'px-2 py-0.5 text-[10px] gap-1 rounded-md';

  const hasSheen =
    resolvedTier === 'TIER_A' || resolvedTier === 'TIER_B' || resolvedTier === 'TIER_C';

  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className={`inline-flex items-center font-medium border ${hasSheen ? 'tier-sheen' : ''} ${meta.containerClass} ${sizeClass}`}
      title={`${meta.letter} (${meta.qualityLabel})${typeof score === 'number' ? ` · ${Math.round(score)}%` : ''}`}
    >
      <Award className={`${size === 'lg' ? 'w-4 h-4' : 'w-3 h-3'} shrink-0 ${meta.iconClass}`} strokeWidth={1.75} />
      <span className="font-semibold tracking-tight">{meta.letter}</span>
      <span className="opacity-80">· {meta.qualityLabel}</span>
      {typeof score === 'number' && !Number.isNaN(score) && (
        <span className="font-mono tabular-nums opacity-90">
          (<CountUpNumber value={Math.round(score)} suffix="%" duration={0.65} />)
        </span>
      )}
    </motion.span>
  );
}
