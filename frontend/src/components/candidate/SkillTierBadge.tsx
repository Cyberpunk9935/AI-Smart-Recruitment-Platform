'use client';

import React from 'react';
import { Award, BadgeCheck, Crown, LucideIcon, Medal } from 'lucide-react';
import { motion } from 'motion/react';
import { useTheme } from '@/context/ThemeContext';
import { CountUpNumber } from '@/components/ui/MotionPrimitives';

interface SkillTierBadgeProps {
  tier?: string | null;
  score?: number | null;
  size?: 'sm' | 'md' | 'lg';
}

interface TierVisualConfig {
  letter: string;
  qualityLabel: string;
  icon: LucideIcon;
  darkContainer: string;
  lightContainer: string;
  darkIconWrap: string;
  lightIconWrap: string;
}

const TIER_STYLES: Record<string, TierVisualConfig> = {
  TIER_A: {
    letter: 'Tier A',
    qualityLabel: 'Verified Expert',
    icon: Crown,
    darkContainer:
      'bg-[#0D231A] border-[#4CC38A]/65 text-[#6EE7B7] shadow-[0_0_18px_-4px_rgba(76,195,138,0.45)]',
    lightContainer:
      'bg-[#ECFDF5] border-[#059669]/45 text-[#065F46] shadow-[0_4px_14px_-4px_rgba(5,150,105,0.28)]',
    darkIconWrap: 'bg-[#4CC38A]/20 border-[#4CC38A]/50 text-[#6EE7B7]',
    lightIconWrap: 'bg-[#10B981]/20 border-[#059669]/40 text-[#047857]',
  },
  TIER_B: {
    letter: 'Tier B',
    qualityLabel: 'Proficient',
    icon: Award,
    darkContainer:
      'bg-[#1E1A0F] border-[#C89B3C]/65 text-[#FDE68A] shadow-[0_0_18px_-4px_rgba(200,155,60,0.42)]',
    lightContainer:
      'bg-[#FFFBEB] border-[#D97706]/45 text-[#92400E] shadow-[0_4px_14px_-4px_rgba(217,119,6,0.25)]',
    darkIconWrap: 'bg-[#C89B3C]/22 border-[#C89B3C]/55 text-[#FBBF24]',
    lightIconWrap: 'bg-[#F59E0B]/20 border-[#D97706]/40 text-[#B45309]',
  },
  TIER_C: {
    letter: 'Tier C',
    qualityLabel: 'Competent',
    icon: Medal,
    darkContainer:
      'bg-[#1B1726] border-[#A78BFA]/55 text-[#DDD6FE] shadow-[0_0_14px_-4px_rgba(167,139,250,0.35)]',
    lightContainer:
      'bg-[#F5F3FF] border-[#7C3AED]/40 text-[#5B21B6] shadow-[0_4px_12px_-4px_rgba(124,58,237,0.22)]',
    darkIconWrap: 'bg-[#A78BFA]/20 border-[#A78BFA]/45 text-[#C4B5FD]',
    lightIconWrap: 'bg-[#8B5CF6]/15 border-[#7C3AED]/35 text-[#6D28D9]',
  },
  TIER_D: {
    letter: 'Tier D',
    qualityLabel: 'Foundational',
    icon: BadgeCheck,
    darkContainer: 'bg-[#151821] border-[#60A5FA]/40 text-[#BFDBFE]',
    lightContainer: 'bg-[#EFF6FF] border-[#2563EB]/35 text-[#1E40AF]',
    darkIconWrap: 'bg-[#60A5FA]/15 border-[#60A5FA]/40 text-[#93C5FD]',
    lightIconWrap: 'bg-[#3B82F6]/15 border-[#2563EB]/35 text-[#1D4ED8]',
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
  const { isDark } = useTheme();
  const resolvedTier = tier || deriveTierFromScore(score);
  if (!resolvedTier) return null;

  const meta = TIER_STYLES[resolvedTier] || TIER_STYLES.TIER_D;
  const TierIcon = meta.icon;

  const sizeClass =
    size === 'lg'
      ? 'pl-2 pr-3.5 py-1.5 text-xs gap-2 rounded-xl'
      : size === 'md'
        ? 'pl-1.5 pr-2.5 py-1 text-[11px] gap-1.5 rounded-lg'
        : 'pl-1 pr-2 py-0.5 text-[10px] gap-1.5 rounded-md';

  const iconBoxSize =
    size === 'lg'
      ? 'w-6 h-6 rounded-lg'
      : size === 'md'
        ? 'w-5 h-5 rounded-md'
        : 'w-4 h-4 rounded';

  const iconSize = size === 'lg' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-3 h-3' : 'w-2.5 h-2.5';

  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={`inline-flex items-center font-medium border ${
        isDark ? meta.darkContainer : meta.lightContainer
      } ${sizeClass}`}
      title={`${meta.letter} (${meta.qualityLabel})${typeof score === 'number' ? ` · ${Math.round(score)}%` : ''}`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center border shrink-0 ${iconBoxSize} ${
          isDark ? meta.darkIconWrap : meta.lightIconWrap
        }`}
      >
        <TierIcon className={iconSize} strokeWidth={2} />
      </span>
      <span className="font-semibold tracking-tight">{meta.letter}</span>
      <span className="opacity-85">· {meta.qualityLabel}</span>
      {typeof score === 'number' && !Number.isNaN(score) && (
        <span className="font-mono tabular-nums font-semibold">
          (<CountUpNumber value={Math.round(score)} suffix="%" duration={0.65} />)
        </span>
      )}
    </motion.span>
  );
}
