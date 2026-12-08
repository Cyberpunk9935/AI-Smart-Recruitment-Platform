import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

export class ScreeningService {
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
}

export default new ScreeningService();
