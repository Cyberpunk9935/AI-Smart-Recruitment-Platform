/**
 * Parse skills from either JSON string or array format
 * Skills are stored as JSON strings in the database but used as arrays in frontend
 */
export function parseSkills(skills: string | string[] | null | undefined): string[] {
  if (!skills) return [];

  try {
    // If it's already an array, return it
    if (Array.isArray(skills)) return skills;

    // If it's a string, try to parse it as JSON
    if (typeof skills === 'string') {
      const parsed = JSON.parse(skills);
      return Array.isArray(parsed) ? parsed : [];
    }

    return [];
  } catch (e) {
    // If parsing fails, return empty array
    console.warn('Failed to parse skills:', skills, e);
    return [];
  }
}

/**
 * Render skill badges with proper parsing
 */
export function renderSkillBadges(
  skills: string | string[] | null | undefined,
  options?: {
    maxSkills?: number;
    className?: string;
  }
) {
  const parsed = parseSkills(skills);
  const max = options?.maxSkills || 5;
  const className = options?.className || "text-[11px] px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300 border border-slate-700/60";

  return {
    skills: parsed.slice(0, max),
    remaining: Math.max(0, parsed.length - max),
    total: parsed.length,
    className,
  };
}
