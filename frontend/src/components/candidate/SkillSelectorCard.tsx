'use client';

import React, { useState } from 'react';
import { Check, Lock, Plus, ShieldCheck, Sparkles, X } from 'lucide-react';

export const SKILL_CATEGORIES: { category: string; skills: string[] }[] = [
  {
    category: 'Frontend & UI',
    skills: ['React', 'TypeScript', 'JavaScript', 'Next.js', 'HTML/CSS', 'Tailwind CSS'],
  },
  {
    category: 'Backend & APIs',
    skills: ['Node.js', 'Python', 'Java', 'REST APIs', 'GraphQL', 'System Design'],
  },
  {
    category: 'Data & Analytics',
    skills: ['Excel', 'SQL', 'Python', 'Tableau', 'Power BI', 'Pandas'],
  },
  {
    category: 'Databases & Cloud',
    skills: ['PostgreSQL', 'MongoDB', 'Docker', 'Kubernetes', 'AWS'],
  },
  {
    category: 'AI & Engineering',
    skills: ['Machine Learning', 'Security & Auth', 'Git'],
  },
];

interface SkillSelectorCardProps {
  selectedSkills: string[];
  onChange: (nextSkills: string[]) => void;
  onSave?: () => void;
  saving?: boolean;
  saveLabel?: string;
  locked?: boolean;
  onConfirmLock?: () => void;
  confirmingLock?: boolean;
  confirmLockLabel?: string;
  onRequestUnlock?: () => void;
}

export default function SkillSelectorCard({
  selectedSkills,
  onChange,
  onSave,
  saving = false,
  saveLabel = 'Save skills',
  locked = false,
  onConfirmLock,
  confirmingLock = false,
  confirmLockLabel = 'Confirm & lock skills',
  onRequestUnlock,
}: SkillSelectorCardProps) {
  const [customSkill, setCustomSkill] = useState('');

  const hasSkill = (skill: string) =>
    selectedSkills.some((s) => s.toLowerCase() === skill.toLowerCase());

  const toggleSkill = (skill: string) => {
    if (locked) return;
    if (hasSkill(skill)) {
      onChange(selectedSkills.filter((s) => s.toLowerCase() !== skill.toLowerCase()));
    } else {
      onChange([...selectedSkills, skill]);
    }
  };

  const handleAddCustom = () => {
    if (locked) return;
    const trimmed = customSkill.trim().replace(/,+$/, '');
    if (!trimmed) return;
    if (!hasSkill(trimmed)) {
      onChange([...selectedSkills, trimmed]);
    }
    setCustomSkill('');
  };

  return (
    <div className="space-y-4 text-xs">
      {locked && (
        <div className="p-3.5 rounded-xl bg-[#171510]/90 border border-[#C89B3C]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2 text-[#F3D792]">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#C89B3C]" strokeWidth={1.75} />
            <div>
              <p className="font-semibold">Skills are confirmed &amp; locked</p>
              <p className="text-[11px] text-[#D4D4D8] mt-0.5">
                Skills can only be locked once before your test. To update them, submit a request for Admin approval.
              </p>
            </div>
          </div>
          {onRequestUnlock && (
            <button
              type="button"
              onClick={onRequestUnlock}
              className="px-3 py-1.5 rounded-lg bg-[#C89B3C] hover:bg-[#D4A94B] text-[#111318] font-semibold text-[11px] shrink-0 transition-colors"
            >
              Request Admin update
            </button>
          )}
        </div>
      )}

      {/* Write custom skill input */}
      {!locked && (
        <div>
          <label htmlFor="custom-skill-input" className="block font-medium text-[#E4E4E7] mb-1.5">
            Write your own skills or pick options below
          </label>
          <div className="flex gap-2">
            <input
              id="custom-skill-input"
              type="text"
              maxLength={50}
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustom();
                }
              }}
              placeholder="Type a skill (e.g. FastAPI, Rust, Figma) and press Add"
              className="flex-1 min-w-0 bg-[#090B0E]/95 border border-white/15 rounded-xl px-3.5 py-2 text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C89B3C]"
            />
            <button
              type="button"
              onClick={handleAddCustom}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191920]/85 hover:bg-[#23232B] border border-white/15 text-[#F8FAFC] font-medium transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.75} />
              Add skill
            </button>
          </div>
        </div>
      )}

      {/* Selected skills summary */}
      {selectedSkills.length > 0 && (
        <div className="p-3 rounded-xl bg-[#090B0E]/80 border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-[#D4D4D8] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.5} />
              {locked ? 'Confirmed locked skills' : 'Selected skills'} ({selectedSkills.length})
            </span>
            {!locked && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[#B4B4BE] hover:text-[#F8FAFC] transition-colors"
              >
                Clear all
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {selectedSkills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C89B3C]/15 border border-[#C89B3C]/40 text-[#F3D792] font-medium text-[11px]"
              >
                {skill}
                {!locked && (
                  <button
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    aria-label={`Remove ${skill}`}
                    className="hover:text-white rounded"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Categorized preset options */}
      {!locked && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SKILL_CATEGORIES.map((group) => (
            <div
              key={group.category}
              className="p-3.5 rounded-xl bg-[#08080A]/80 border border-white/[0.08] space-y-2"
            >
              <p className="text-[11px] font-medium text-[#B4B4BE]">{group.category}</p>
              <div className="flex flex-wrap gap-1.5">
                {group.skills.map((skill) => {
                  const active = hasSkill(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleSkill(skill)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                        active
                          ? 'bg-[#C89B3C] text-[#111318] border-[#C89B3C]'
                          : 'bg-[#141418]/80 text-[#E4E4E7] border-white/10 hover:border-white/25 hover:bg-[#1C1C23]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" strokeWidth={2.2} />}
                      <span>{skill}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {!locked && (onSave || onConfirmLock) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
          <p className="text-[11px] text-[#B4B4BE]">
            Confirming locks your skill list for the AI MCQ test. Changes later require Admin approval.
          </p>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {onSave && (
              <button
                type="button"
                onClick={onSave}
                disabled={saving || confirmingLock || selectedSkills.length === 0}
                className="px-3.5 py-2 rounded-lg bg-[#191920] hover:bg-[#23232B] border border-white/15 text-[#EDEDED] font-medium transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : saveLabel}
              </button>
            )}
            {onConfirmLock && (
              <button
                type="button"
                onClick={onConfirmLock}
                disabled={confirmingLock || saving || selectedSkills.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C89B3C] hover:bg-[#D6AA4C] text-[#111318] font-semibold transition-colors disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} />
                {confirmingLock ? 'Locking...' : confirmLockLabel}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
