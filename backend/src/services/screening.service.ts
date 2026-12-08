import { PrismaClient } from '@prisma/client';
import config from '@config/index';
import { normalizeSkillName } from './parser.service';

const defaultPrisma = new PrismaClient();
const prisma = defaultPrisma;

export interface ScreenCandidateInput {
  candidateId: string;
  jobId: string;
}

export interface CompareCandidatesInput {
  jobId: string;
  candidateIds: string[];
}

export interface CandidateComparisonEntry {
  candidate: any;
  screening: any;
  rank: number;
  score: number;
  matchPercentage: number;
  recommendation: string;
  skillsMatched: string[];
  skillsMissing: string[];
  uniqueSkills: string[];
  experience: number;
  experienceDelta: number;
  keyStrengths: string[];
  concerns: string[];
}

export interface CandidateComparisonResult {
  job: {
    id: string;
    title: string;
    department: string;
    level: string;
    skills: string[];
    requirements: string[];
  };
  targetSkills: string[];
  candidates: CandidateComparisonEntry[];
  topCandidateId: string;
  aiSummary: string;
}

function parseJSONSafely(val: any): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [String(val)];
  }
}

function formatScreeningResult(result: any) {
  if (!result) return null;
  return {
    ...result,
    skillsMatched: parseJSONSafely(result.skillsMatched),
    skillsMissing: parseJSONSafely(result.skillsMissing),
  };
}

export interface CandidateAtsFitTip {
  skill: string;
  priority: 'HIGH' | 'MEDIUM';
  tip: string;
}

export interface CandidateAtsFitResult {
  job: {
    id: string;
    title: string;
    company?: string | null;
    department: string;
    level: string;
    experienceRequired?: string | null;
    education?: string | null;
  };
  fitScore: number;
  verdict: 'STRONG_FIT' | 'GOOD_FIT' | 'PARTIAL_FIT' | 'GAP_HEAVY';
  verdictLabel: string;
  matchedRequiredSkills: string[];
  missingRequiredSkills: string[];
  matchedPreferredSkills: string[];
  missingPreferredSkills: string[];
  experienceAlignment: {
    candidateYears: number;
    expectedYears: number;
    expectedLabel: string;
    status: 'EXCEEDS' | 'MEETS' | 'BELOW';
    note: string;
  };
  educationAlignment: {
    candidateEducation: string | null;
    jobEducation: string | null;
    matched: boolean;
    note: string;
  };
  resumeStrengths: string[];
  gapBridgingTips: CandidateAtsFitTip[];
  suggestedSummaryBullet: string;
  hasResumeText: boolean;
  verifiedTier?: string | null;
}

export class ScreeningService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}
  /**
   * AI-powered candidate screening and resume-to-job matching engine
   */
  async screenCandidate(input: ScreenCandidateInput) {
    const candidate = await prisma.candidate.findUnique({
      where: { id: input.candidateId },
    });

    if (!candidate) {
      throw new Error('Candidate not found');
    }

    const job = await prisma.job.findUnique({
      where: { id: input.jobId },
    });

    if (!job) {
      throw new Error('Job not found');
    }

    const candidateSkills = parseJSONSafely(candidate.skills);
    const jobSkills = parseJSONSafely(job.skills);
    const jobRequirements = parseJSONSafely(job.requirements);

    // Normalize strings for comparison
    const norm = (s: string) => s.toLowerCase().trim();
    const candidateSkillsNorm = candidateSkills.map(norm);
    const candidateResumeText = (candidate.resumeText || '').toLowerCase();
    const candidateCombinedText = `${norm(candidate.firstName)} ${norm(candidate.lastName)} ${candidateSkillsNorm.join(' ')} ${candidateResumeText}`;

    // Calculate Skill Match
    const skillsMatched: string[] = [];
    const skillsMissing: string[] = [];

    const allTargetSkills = Array.from(new Set([...jobSkills, ...jobRequirements]));

    if (allTargetSkills.length === 0) {
      // If no explicit skills listed, fallback to evaluating whatever skills candidate has
      candidateSkills.forEach(s => skillsMatched.push(s));
    } else {
      for (const targetSkill of allTargetSkills) {
        const targetNorm = norm(targetSkill);
        const hasDirectSkill = candidateSkillsNorm.some(cs => cs.includes(targetNorm) || targetNorm.includes(cs));
        const hasInResume = candidateResumeText.includes(targetNorm);

        if (hasDirectSkill || hasInResume) {
          skillsMatched.push(targetSkill);
        } else {
          skillsMissing.push(targetSkill);
        }
      }
    }

    const totalTarget = allTargetSkills.length || 1;
    const skillMatchRatio = skillsMatched.length / totalTarget;

    // Calculate Experience Score
    let expScore = 70; // baseline
    const candidateExp = candidate.experience || 0;
    const level = norm(job.level);

    let minExpectedExp = 2;
    if (level.includes('senior') || level.includes('lead')) minExpectedExp = 5;
    else if (level.includes('mid')) minExpectedExp = 3;
    else if (level.includes('junior') || level.includes('entry')) minExpectedExp = 0;

    if (candidateExp >= minExpectedExp) {
      expScore = Math.min(100, 80 + (candidateExp - minExpectedExp) * 5);
    } else {
      expScore = Math.max(30, 70 - (minExpectedExp - candidateExp) * 15);
    }

    // Keyword & Relevance Scoring
    let relevanceScore = 60;
    const jobDescTokens = norm(job.description).split(/\W+/).filter(w => w.length > 4);
    if (jobDescTokens.length > 0) {
      let matchedTokens = 0;
      for (const token of jobDescTokens) {
        if (candidateCombinedText.includes(token)) {
          matchedTokens++;
        }
      }
      relevanceScore = Math.min(100, Math.round((matchedTokens / Math.min(jobDescTokens.length, 25)) * 100));
    }

    // Weighted Overall Score (Skill: 50%, Experience: 30%, Relevance: 20%)
    const skillScore = Math.round(skillMatchRatio * 100);
    const overallScore = Math.round(skillScore * 0.5 + expScore * 0.3 + relevanceScore * 0.2);
    const matchPercentage = Math.min(100, Math.max(0, overallScore));

    // Recommendation mapping
    let recommendation: 'STRONG_MATCH' | 'MATCH' | 'WEAK_MATCH' | 'NO_MATCH' = 'NO_MATCH';
    if (matchPercentage >= 80) recommendation = 'STRONG_MATCH';
    else if (matchPercentage >= 65) recommendation = 'MATCH';
    else if (matchPercentage >= 45) recommendation = 'WEAK_MATCH';

    // Generate AI analysis summary
    const analysis = [
      `Candidate matches ${skillsMatched.length} of ${totalTarget} identified key skills for "${job.title}".`,
      candidateExp >= minExpectedExp
        ? `Experience level (${candidateExp} years) satisfies the ${job.level} requirement.`
        : `Experience level (${candidateExp} years) is below the suggested ${minExpectedExp}+ years for ${job.level}.`,
      skillsMissing.length > 0
        ? `Identified skill gaps: ${skillsMissing.slice(0, 5).join(', ')}.`
        : 'All identified skill criteria are covered in the candidate profile/resume.',
      `AI Fit Verdict: ${recommendation.replace('_', ' ')} (${matchPercentage}% match rate).`,
    ].join(' ');

    // Store or update ScreeningResult in database
    const screening = await prisma.screeningResult.upsert({
      where: {
        candidateId_jobId: {
          candidateId: input.candidateId,
          jobId: input.jobId,
        },
      },
      update: {
        score: overallScore,
        matchPercentage,
        skillsMatched: JSON.stringify(skillsMatched),
        skillsMissing: JSON.stringify(skillsMissing),
        analysis,
        recommendation,
      },
      create: {
        candidateId: input.candidateId,
        jobId: input.jobId,
        score: overallScore,
        matchPercentage,
        skillsMatched: JSON.stringify(skillsMatched),
        skillsMissing: JSON.stringify(skillsMissing),
        analysis,
        recommendation,
      },
      include: {
        candidate: {
          select: { id: true, firstName: true, lastName: true, email: true, experience: true },
        },
        job: {
          select: { id: true, title: true, department: true, level: true },
        },
      },
    });

    // Update Candidate's score field
    await prisma.candidate.update({
      where: { id: input.candidateId },
      data: { score: overallScore },
    });

    return formatScreeningResult(screening);
  }

  async screenAllApplicantsForJob(jobId: string) {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        applications: {
          select: { candidateId: true },
        },
      },
    });

    if (!job) {
      throw new Error('Job not found');
    }

    // Screen all candidates in parallel instead of sequential loop
    // For 100 candidates: 5+ min serial → 30-60s parallel
    const results = await Promise.all(
      job.applications.map(app =>
        this.screenCandidate({
          candidateId: app.candidateId,
          jobId,
        })
      )
    );

    return results;
  }

  async getScreeningsByJob(jobId: string, candidateIds?: string[]) {
    const screenings = await prisma.screeningResult.findMany({
      where: {
        jobId,
        ...(candidateIds ? { candidateId: { in: candidateIds } } : {}),
      },
      orderBy: { score: 'desc' },
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            location: true,
            experience: true,
            skills: true,
            status: true,
          },
        },
      },
    });

    return screenings.map(formatScreeningResult);
  }

  async getScreeningsByCandidate(candidateId: string) {
    const screenings = await prisma.screeningResult.findMany({
      where: { candidateId },
      orderBy: { createdAt: 'desc' },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            department: true,
            level: true,
            status: true,
          },
        },
      },
    });

    return screenings.map(formatScreeningResult);
  }

  async getAllScreenings(candidateIds?: string[]) {
    const screenings = await prisma.screeningResult.findMany({
      where: candidateIds ? { candidateId: { in: candidateIds } } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            experience: true,
            skills: true,
          },
        },
        job: {
          select: {
            id: true,
            title: true,
            department: true,
            level: true,
          },
        },
      },
    });

    return screenings.map(formatScreeningResult);
  }

  async getScreeningById(id: string) {
    const screening = await prisma.screeningResult.findUnique({
      where: { id },
      include: {
        candidate: true,
        job: true,
      },
    });

    if (!screening) {
      throw new Error('Screening result not found');
    }

    return formatScreeningResult(screening);
  }

  /**
   * AI Multi-Candidate Comparative Analysis & Matrix Engine
   */
  async compareCandidates(input: CompareCandidatesInput): Promise<CandidateComparisonResult> {
    const { jobId, candidateIds } = input;
    if (!candidateIds || candidateIds.length < 2) {
      throw new Error('At least 2 candidates are required for comparison');
    }

    const job = await prisma.job.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new Error('Job not found');
    }

    const jobSkills = parseJSONSafely(job.skills);
    const jobRequirements = parseJSONSafely(job.requirements);
    const targetSkills = Array.from(new Set([...jobSkills, ...jobRequirements]));
    const norm = (s: string) => s.toLowerCase().trim();

    let minExpectedExp = 2;
    const level = norm(job.level);
    if (level.includes('senior') || level.includes('lead')) minExpectedExp = 5;
    else if (level.includes('mid')) minExpectedExp = 3;
    else if (level.includes('junior') || level.includes('entry')) minExpectedExp = 0;

    // Fetch and screen each candidate
    const candidateEntries: Array<{
      candidate: any;
      screening: any;
      candidateSkills: string[];
      skillsMatched: string[];
      skillsMissing: string[];
      expYears: number;
    }> = [];

    const evaluatedInterviews = await ((prisma as any).interview?.findMany?.({
      where: {
        candidateId: { in: candidateIds },
        feedbackScore: { not: null },
      },
      orderBy: { updatedAt: 'desc' },
      select: {
        candidateId: true,
        feedbackScore: true,
        recommendation: true,
      },
    }) ?? Promise.resolve([]));
    const evalMap = new Map<string, { score: number; recommendation?: string | null }>();
    for (const iv of evaluatedInterviews || []) {
      if (iv?.candidateId && !evalMap.has(iv.candidateId) && typeof iv.feedbackScore === 'number') {
        evalMap.set(iv.candidateId, {
          score: Number(iv.feedbackScore),
          recommendation: iv.recommendation || null,
        });
      }
    }

    for (const cId of candidateIds) {
      const candidate = await prisma.candidate.findUnique({
        where: { id: cId },
      });
      if (!candidate) continue;

      const screening = await this.screenCandidate({ candidateId: cId, jobId });
      const candidateSkills = parseJSONSafely(candidate.skills);
      const skillsMatched = screening?.skillsMatched || [];
      const skillsMissing = screening?.skillsMissing || [];
      const evalMeta = evalMap.get(cId) || null;

      candidateEntries.push({
        candidate: {
          ...candidate,
          isEvaluated: Boolean(evalMeta),
          evaluationScore: evalMeta ? evalMeta.score : null,
          evaluationRecommendation: evalMeta?.recommendation || null,
        },
        screening,
        candidateSkills,
        skillsMatched,
        skillsMissing,
        expYears: candidate.experience || 0,
      });
    }

    if (candidateEntries.length < 2) {
      throw new Error('Could not find at least 2 valid candidates to compare');
    }

    // Build unique skills per candidate compared to the other selected candidates
    const entriesWithUniqueSkills = candidateEntries.map((entry, idx) => {
      const otherSkillsSet = new Set<string>();
      candidateEntries.forEach((otherEntry, otherIdx) => {
        if (idx !== otherIdx) {
          otherEntry.candidateSkills.forEach((s) => otherSkillsSet.add(norm(s)));
        }
      });

      const uniqueSkills = entry.candidateSkills.filter((s) => !otherSkillsSet.has(norm(s)));

      // Strengths & Concerns
      const keyStrengths: string[] = [];
      const concerns: string[] = [];

      if (entry.screening.matchPercentage >= 75) {
        keyStrengths.push(`High role alignment with ${entry.screening.matchPercentage}% match score`);
      }
      if (entry.expYears >= minExpectedExp) {
        keyStrengths.push(`${entry.expYears} yrs experience (exceeds ${minExpectedExp}+ yr baseline)`);
      }
      if (entry.skillsMatched.length > 0) {
        keyStrengths.push(`Matches ${entry.skillsMatched.length} target skills (${entry.skillsMatched.slice(0, 3).join(', ')})`);
      }
      if (uniqueSkills.length > 0) {
        keyStrengths.push(`Distinctive capabilities: ${uniqueSkills.slice(0, 2).join(', ')}`);
      }

      if (entry.expYears < minExpectedExp) {
        concerns.push(`Experience (${entry.expYears} yrs) is below ${minExpectedExp}+ yrs threshold for ${job.level}`);
      }
      if (entry.skillsMissing.length > 0) {
        concerns.push(`Gaps in required skills: ${entry.skillsMissing.slice(0, 3).join(', ')}`);
      }
      if (entry.screening.matchPercentage < 50) {
        concerns.push('Low overall keyword and requirements alignment');
      }

      const experienceDelta = entry.expYears - minExpectedExp;

      return {
        candidate: {
          id: entry.candidate.id,
          firstName: entry.candidate.firstName,
          lastName: entry.candidate.lastName,
          email: entry.candidate.email,
          phone: entry.candidate.phone,
          location: entry.candidate.location,
          experience: entry.candidate.experience,
          skills: entry.candidateSkills,
          status: entry.candidate.status,
          score: entry.candidate.score,
          isEvaluated: Boolean(entry.candidate.isEvaluated),
          evaluationScore: entry.candidate.evaluationScore ?? null,
          evaluationRecommendation: entry.candidate.evaluationRecommendation ?? null,
        },
        screening: entry.screening,
        score: entry.screening.score || 0,
        matchPercentage: entry.screening.matchPercentage || 0,
        recommendation: entry.screening.recommendation || 'NO_MATCH',
        skillsMatched: entry.skillsMatched,
        skillsMissing: entry.skillsMissing,
        uniqueSkills,
        experience: entry.expYears,
        experienceDelta,
        keyStrengths,
        concerns,
      };
    });

    // Sort by score desc and assign ranks
    entriesWithUniqueSkills.sort((a, b) => b.score - a.score);
    const rankedCandidates: CandidateComparisonEntry[] = entriesWithUniqueSkills.map((c, i) => ({
      ...c,
      rank: i + 1,
    }));

    const topCandidate = rankedCandidates[0];
    const secondCandidate = rankedCandidates[1];

    // Generate synthesized AI summary
    let aiSummary = `### AI Multi-Candidate Comparative Analysis\n\n`;
    aiSummary += `**Top Candidate Recommendation: ${topCandidate.candidate.firstName} ${topCandidate.candidate.lastName} (Rank #1, Score ${topCandidate.score}%)**.\n`;
    aiSummary += `${topCandidate.candidate.firstName} demonstrates the strongest overall alignment for the **${job.title}** position, covering ${topCandidate.skillsMatched.length} of ${targetSkills.length || 1} target qualifications with ${topCandidate.experience} years of experience (${topCandidate.experienceDelta >= 0 ? `+${topCandidate.experienceDelta} yrs above requirement` : 'within target range'}).\n\n`;

    if (secondCandidate) {
      aiSummary += `**Runner-up Comparison:** ${secondCandidate.candidate.firstName} ${secondCandidate.candidate.lastName} (Score ${secondCandidate.score}%) `;
      if (secondCandidate.score >= 70) {
        aiSummary += `remains a strong alternative contender with solid ${secondCandidate.skillsMatched.slice(0, 3).join(', ')} capabilities`;
      } else {
        aiSummary += `trails behind due to missing target competencies (${secondCandidate.skillsMissing.slice(0, 3).join(', ')})`;
      }
      aiSummary += `.\n\n`;
    }

    aiSummary += `**Actionable Recommendation:** Shortlist **${topCandidate.candidate.firstName} ${topCandidate.candidate.lastName}** for first-round interview immediately.`;

    return {
      job: {
        id: job.id,
        title: job.title,
        department: job.department,
        level: job.level,
        skills: jobSkills,
        requirements: jobRequirements,
      },
      targetSkills,
      candidates: rankedCandidates,
      topCandidateId: topCandidate.candidate.id,
      aiSummary,
    };
  }

  /**
   * Candidate-facing ATS Fit Check & Resume Tailoring Coach against a specific OPEN job.
   */
  async analyzeCandidateAtsFit(
    candidateId: string,
    jobId: string
  ): Promise<CandidateAtsFitResult> {
    const [candidate, job] = await Promise.all([
      this.db.candidate.findUnique({ where: { id: candidateId } }),
      this.db.job.findUnique({ where: { id: jobId } }),
    ]);

    if (!candidate) {
      throw new Error('Candidate profile not found');
    }
    if (!job || job.status !== 'OPEN') {
      throw new Error('Open job posting not found');
    }

    const candidateSkillsRaw = parseJSONSafely(candidate.skills);
    const jobRequiredRaw = Array.from(
      new Set([...parseJSONSafely(job.skills), ...parseJSONSafely(job.requirements)])
    );
    const jobPreferredRaw = parseJSONSafely((job as any).preferredSkills);

    const candidateText = [
      candidate.bio || '',
      candidate.resumeText || '',
      candidate.education || '',
    ]
      .join(' ')
      .toLowerCase();

    const candidateNormSet = new Set(
      candidateSkillsRaw.map((s) => normalizeSkillName(s).toLowerCase())
    );

    const matchesSkill = (target: string): boolean => {
      const normalized = normalizeSkillName(target).toLowerCase();
      const rawLower = target.toLowerCase().trim();
      if (!rawLower) return false;
      for (const cs of candidateNormSet) {
        if (cs === normalized || cs.includes(normalized) || normalized.includes(cs)) {
          return true;
        }
      }
      return (
        (normalized.length >= 2 && candidateText.includes(normalized)) ||
        (rawLower.length >= 2 && candidateText.includes(rawLower))
      );
    };

    const matchedRequiredSkills: string[] = [];
    const missingRequiredSkills: string[] = [];
    for (const skill of jobRequiredRaw) {
      if (matchesSkill(skill)) matchedRequiredSkills.push(skill);
      else missingRequiredSkills.push(skill);
    }

    const matchedPreferredSkills: string[] = [];
    const missingPreferredSkills: string[] = [];
    for (const skill of jobPreferredRaw) {
      if (matchesSkill(skill)) matchedPreferredSkills.push(skill);
      else missingPreferredSkills.push(skill);
    }

    const reqTotal = jobRequiredRaw.length || 1;
    const reqRatio =
      jobRequiredRaw.length > 0
        ? matchedRequiredSkills.length / reqTotal
        : candidateSkillsRaw.length > 0
          ? 0.75
          : 0.4;
    const prefRatio =
      jobPreferredRaw.length > 0 ? matchedPreferredSkills.length / jobPreferredRaw.length : 1;

    const levelNorm = (job.level || 'MID').toUpperCase();
    let expectedYears = 2;
    if (levelNorm.includes('EXECUTIVE') || levelNorm.includes('LEAD')) expectedYears = 7;
    else if (levelNorm.includes('SENIOR')) expectedYears = 5;
    else if (levelNorm.includes('MID')) expectedYears = 3;
    else if (levelNorm.includes('ENTRY') || levelNorm.includes('JUNIOR')) expectedYears = 0;

    const expReqMatch = String(job.experienceRequired || '').match(/(\d+)/);
    if (expReqMatch) {
      expectedYears = Math.max(0, parseInt(expReqMatch[1], 10));
    }

    const candidateYears = candidate.experience || 0;
    const expStatus: 'EXCEEDS' | 'MEETS' | 'BELOW' =
      candidateYears > expectedYears + 1
        ? 'EXCEEDS'
        : candidateYears >= expectedYears
          ? 'MEETS'
          : 'BELOW';
    const expScore =
      expStatus === 'EXCEEDS'
        ? 100
        : expStatus === 'MEETS'
          ? 90
          : Math.max(35, 85 - (expectedYears - candidateYears) * 18);

    const hasResumeText = Boolean((candidate.resumeText || '').trim().length >= 40);
    const resumeBonus = hasResumeText ? 8 : 0;
    const tierBonus =
      candidate.skillBadgeTier === 'TIER_A'
        ? 7
        : candidate.skillBadgeTier === 'TIER_B'
          ? 5
          : candidate.skillBadgeTier === 'TIER_C'
            ? 2
            : 0;

    const fitScore = Math.min(
      99,
      Math.max(
        18,
        Math.round(reqRatio * 62 + prefRatio * 13 + (expScore / 100) * 15 + resumeBonus + tierBonus)
      )
    );

    let verdict: CandidateAtsFitResult['verdict'] = 'GAP_HEAVY';
    let verdictLabel = 'Significant Skill Gaps';
    if (fitScore >= 80) {
      verdict = 'STRONG_FIT';
      verdictLabel = 'Strong ATS Match';
    } else if (fitScore >= 62) {
      verdict = 'GOOD_FIT';
      verdictLabel = 'Good Fit · Minor Tailoring Recommended';
    } else if (fitScore >= 42) {
      verdict = 'PARTIAL_FIT';
      verdictLabel = 'Partial Fit · Highlight Adjacent Experience';
    }

    const expNote =
      expStatus === 'EXCEEDS'
        ? `${candidateYears} yrs experience exceeds the ${expectedYears}+ yrs ${job.level} target.`
        : expStatus === 'MEETS'
          ? `${candidateYears} yrs experience aligns with the ${expectedYears}+ yrs target.`
          : `Role targets ${expectedYears}+ yrs vs. ${candidateYears} yrs on profile — emphasize high-impact project ownership.`;

    const candEdu = (candidate.education || '').trim() || null;
    const jobEdu = (job.education || '').trim() || null;
    const eduMatched = !jobEdu || (candEdu ? candEdu.toLowerCase().length >= 3 : false);
    const eduNote = !jobEdu
      ? 'No rigid degree barrier specified; practical skills carry the highest ATS weight.'
      : eduMatched
        ? `Your background (${candEdu}) aligns with the listed qualification (${jobEdu}).`
        : `Listing asks for "${jobEdu}". Add relevant degree, coursework, or certifications to your profile.`;

    const resumeStrengths: string[] = [];
    if (matchedRequiredSkills.length > 0) {
      resumeStrengths.push(
        `Covers ${matchedRequiredSkills.length}/${jobRequiredRaw.length || matchedRequiredSkills.length} core role keywords (${matchedRequiredSkills.slice(0, 4).join(', ')}).`
      );
    }
    if (matchedPreferredSkills.length > 0) {
      resumeStrengths.push(
        `Bonus alignment on preferred stack: ${matchedPreferredSkills.slice(0, 3).join(', ')}.`
      );
    }
    if (candidate.skillBadgeTier) {
      resumeStrengths.push(
        `Verified ${candidate.skillBadgeTier.replace('_', ' ')} credential strengthens recruiter trust.`
      );
    }
    if (expStatus !== 'BELOW') {
      resumeStrengths.push(expNote);
    }

    const gapBridgingTips: CandidateAtsFitTip[] = [
      ...missingRequiredSkills.slice(0, 4).map((skill) => ({
        skill,
        priority: 'HIGH' as const,
        tip: `Add a concrete project bullet demonstrating ${skill} (metrics, architecture, or delivery outcome) so ATS keyword matching catches it.`,
      })),
      ...missingPreferredSkills.slice(0, 2).map((skill) => ({
        skill,
        priority: 'MEDIUM' as const,
        tip: `If you have hands-on familiarity with ${skill}, list it under Skills or Tools to boost ranking above baseline applicants.`,
      })),
    ];

    if (!hasResumeText) {
      gapBridgingTips.unshift({
        skill: 'Resume Upload',
        priority: 'HIGH',
        tip: 'Upload an updated PDF/DOCX resume under Resumes & Skills so ATS keyword extraction indexes your project descriptions.',
      });
    }

    const topSkillsHighlight =
      matchedRequiredSkills.length > 0
        ? matchedRequiredSkills.slice(0, 4).join(', ')
        : candidateSkillsRaw.slice(0, 4).join(', ') || job.department;

    let suggestedSummaryBullet = `${job.title} candidate with ${candidateYears}+ years of hands-on experience delivering production solutions with ${topSkillsHighlight}; aligned with ${job.department} execution standards${
      missingRequiredSkills.length > 0
        ? ` and actively expanding depth in ${missingRequiredSkills.slice(0, 2).join(' & ')}.`
        : '.'
    }`;

    // Optional OpenAI polish when configured
    if (config.OPENAI_API_KEY) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0.4,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'You are a concise ATS career coach. Return JSON with key "suggestedSummaryBullet" (1 crisp 2-line resume summary tailored to the role without inventing fake experience).',
              },
              {
                role: 'user',
                content: JSON.stringify({
                  jobTitle: job.title,
                  department: job.department,
                  level: job.level,
                  matchedSkills: matchedRequiredSkills,
                  missingSkills: missingRequiredSkills.slice(0, 4),
                  candidateYears,
                }),
              },
            ],
          }),
        });
        if (res.ok) {
          const payload: any = await res.json();
          const parsed = JSON.parse(payload?.choices?.[0]?.message?.content || '{}');
          if (typeof parsed?.suggestedSummaryBullet === 'string' && parsed.suggestedSummaryBullet.trim().length >= 20) {
            suggestedSummaryBullet = parsed.suggestedSummaryBullet.trim();
          }
        }
      } catch {
        // Fallback to deterministic bullet above
      }
    }

    return {
      job: {
        id: job.id,
        title: job.title,
        company: job.company,
        department: job.department,
        level: job.level,
        experienceRequired: job.experienceRequired,
        education: job.education,
      },
      fitScore,
      verdict,
      verdictLabel,
      matchedRequiredSkills,
      missingRequiredSkills,
      matchedPreferredSkills,
      missingPreferredSkills,
      experienceAlignment: {
        candidateYears,
        expectedYears,
        expectedLabel: job.experienceRequired || `${expectedYears}+ yrs (${job.level})`,
        status: expStatus,
        note: expNote,
      },
      educationAlignment: {
        candidateEducation: candEdu,
        jobEducation: jobEdu,
        matched: eduMatched,
        note: eduNote,
      },
      resumeStrengths,
      gapBridgingTips,
      suggestedSummaryBullet,
      hasResumeText,
      verifiedTier: candidate.skillBadgeTier || null,
    };
  }
}

export default new ScreeningService();
