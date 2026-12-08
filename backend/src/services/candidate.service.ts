import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface CreateCandidateInput {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  location?: string;
  linkedIn?: string;
  portfolio?: string;
  skills?: string[];
  experience?: number;
}

export interface UpdateCandidateInput {
  firstName?: string;
  lastName?: string;
  phone?: string;
  location?: string;
  linkedIn?: string;
  portfolio?: string;
  github?: string;
  bio?: string;
  education?: string;
  notificationPrefs?: string;
  skills?: string[];
  experience?: number;
  status?: string;
  notes?: string;
}

function parseSkillsList(val: any): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((s) => String(s).trim()).filter(Boolean);
      }
    } catch {
      return trimmed
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function formatCandidate(cand: any) {
  if (!cand) return cand;
  const { skillTestQuestionsSeen: _ignoredSeen, ...safeCandidate } = cand;
  const evaluatedInterview = Array.isArray(cand.interviews)
    ? cand.interviews.find((iv: any) => typeof iv?.feedbackScore === 'number')
    : null;
  return {
    ...safeCandidate,
    skills: parseSkillsList(cand.skills),
    isEvaluated: Boolean(evaluatedInterview),
    evaluationScore: evaluatedInterview ? Number(evaluatedInterview.feedbackScore) : null,
    evaluationRecommendation: evaluatedInterview?.recommendation || null,
  };
}

export class CandidateService {
  async createCandidate(input: CreateCandidateInput, createdBy: string) {
    // Check if candidate already exists
    const existingCandidate = await prisma.candidate.findUnique({
      where: { email: input.email },
    });

    if (existingCandidate) {
      throw new Error('Candidate with this email already exists');
    }

    const candidate = await prisma.candidate.create({
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        location: input.location,
        linkedIn: input.linkedIn,
        portfolio: input.portfolio,
        skills: input.skills ? JSON.stringify(input.skills) : null,
        experience: input.experience,
        createdBy,
      },
    });

    return formatCandidate(candidate);
  }

  async getCandidates(page: number = 1, limit: number = 10, status?: string) {
    const skip = (page - 1) * limit;

    const where = status ? { status } : {};

    const [candidates, total] = await Promise.all([
      prisma.candidate.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          creator: {
            select: { firstName: true, lastName: true, email: true },
          },
          applications: {
            orderBy: { appliedAt: 'desc' },
            include: {
              job: {
                select: { id: true, title: true, department: true, level: true },
              },
            },
          },
          interviews: {
            where: { feedbackScore: { not: null } },
            orderBy: { updatedAt: 'desc' },
            take: 3,
            select: {
              id: true,
              status: true,
              feedbackScore: true,
              technicalScore: true,
              communicationScore: true,
              problemSolvingScore: true,
              recommendation: true,
              updatedAt: true,
            },
          },
        },
      }),
      prisma.candidate.count({ where }),
    ]);

    return {
      candidates: candidates.map(formatCandidate),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getCandidateById(id: string) {
    const candidate = await prisma.candidate.findUnique({
      where: { id },
      include: {
        creator: {
          select: { firstName: true, lastName: true, email: true },
        },
        applications: {
          include: {
            job: {
              select: { id: true, title: true, department: true },
            },
          },
        },
        screenings: true,
        interviews: {
          include: {
            interviewer: {
              select: { firstName: true, lastName: true, email: true },
            },
          },
        },
      },
    });

    if (!candidate) {
      throw new Error('Candidate not found');
    }

    return formatCandidate(candidate);
  }

  async updateCandidate(id: string, input: UpdateCandidateInput) {
    const candidate = await prisma.candidate.findUnique({
      where: { id },
    });

    if (!candidate) {
      throw new Error('Candidate not found');
    }

    const { skills, ...rest } = input;
    const data: any = { ...rest };
    if (skills !== undefined) {
      data.skills = skills ? JSON.stringify(skills) : null;
    }

    const updated = await prisma.candidate.update({
      where: { id },
      data,
    });

    return formatCandidate(updated);
  }

  async deleteCandidate(id: string) {
    const candidate = await prisma.candidate.findUnique({
      where: { id },
    });

    if (!candidate) {
      throw new Error('Candidate not found');
    }

    await prisma.candidate.delete({
      where: { id },
    });

    return { message: 'Candidate deleted successfully' };
  }

  async uploadResume(candidateId: string, resumeUrl: string, resumeText?: string) {
    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
    });

    if (!candidate) {
      throw new Error('Candidate not found');
    }

    const updated = await prisma.candidate.update({
      where: { id: candidateId },
      data: {
        resume: resumeUrl,
        resumeText: resumeText,
      },
    });

    return formatCandidate(updated);
  }

  async searchCandidates(query: string, limit: number = 10) {
    const candidates = await prisma.candidate.findMany({
      where: {
        OR: [
          { firstName: { contains: query } },
          { lastName: { contains: query } },
          { email: { contains: query } },
          { skills: { contains: query } },
        ],
      },
      take: limit,
    });

    return candidates.map(formatCandidate);
  }
}

export default new CandidateService();
