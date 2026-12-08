import { PrismaClient } from '@prisma/client';
import notificationService from './notification.service';

const prisma = new PrismaClient();

export interface CreateApplicationInput {
  candidateId: string;
  jobId: string;
  notes?: string;
}

export interface UpdateApplicationInput {
  status?: string;
  notes?: string;
}

export interface ApplicationFilterParams {
  page?: number;
  limit?: number;
  jobId?: string;
  candidateId?: string;
  status?: string;
}

function parseCandidateSkills(app: any) {
  if (!app) return null;
  const candidate = app.candidate;
  const interviewsList = Array.isArray(app.interviews) ? app.interviews : [];
  const evaluatedInterview = interviewsList.find(
    (iv: any) => typeof iv?.feedbackScore === 'number'
  );
  const completedAssessments = Array.isArray(candidate?.assessments) ? candidate.assessments : [];
  const jobAssessments = completedAssessments.filter((a: any) => a?.jobId === app.jobId);
  const matchingAssessment =
    jobAssessments.find((a: any) => Math.round(a?.scorePercentage ?? 0) >= 60) ||
    completedAssessments.find((a: any) => Math.round(a?.scorePercentage ?? 0) >= 60) ||
    jobAssessments[0] ||
    completedAssessments[0] ||
    null;
  const preInterviewScore =
    typeof matchingAssessment?.scorePercentage === 'number'
      ? Math.round(matchingAssessment.scorePercentage)
      : null;
  const preInterviewEligible = preInterviewScore !== null ? preInterviewScore >= 60 : null;
  return {
    ...app,
    isEvaluated: Boolean(evaluatedInterview),
    evaluationScore: evaluatedInterview ? Number(evaluatedInterview.feedbackScore) : null,
    evaluationRecommendation: evaluatedInterview?.recommendation || null,
    preInterviewScore,
    preInterviewEligible,
    candidate: candidate
      ? {
          ...candidate,
          isEvaluated: Boolean(evaluatedInterview),
          evaluationScore: evaluatedInterview ? Number(evaluatedInterview.feedbackScore) : null,
          evaluationRecommendation: evaluatedInterview?.recommendation || null,
          skills: candidate.skills
            ? typeof candidate.skills === 'string'
              ? JSON.parse(candidate.skills)
              : candidate.skills
            : [],
        }
      : candidate,
    job: app.job
      ? {
          ...app.job,
          skills: app.job.skills
            ? typeof app.job.skills === 'string'
              ? JSON.parse(app.job.skills)
              : app.job.skills
            : [],
          requirements: app.job.requirements
            ? typeof app.job.requirements === 'string'
              ? JSON.parse(app.job.requirements)
              : app.job.requirements
            : [],
        }
      : app.job,
  };
}

export class ApplicationService {
  async createApplication(input: CreateApplicationInput) {
    // Check if candidate exists
    const candidate = await prisma.candidate.findUnique({
      where: { id: input.candidateId },
    });

    if (!candidate) {
      throw new Error('Candidate not found');
    }

    // Check if job exists
    const job = await prisma.job.findUnique({
      where: { id: input.jobId },
    });

    if (!job) {
      throw new Error('Job not found');
    }

    // Check for existing application
    const existing = await prisma.application.findUnique({
      where: {
        candidateId_jobId: {
          candidateId: input.candidateId,
          jobId: input.jobId,
        },
      },
    });

    if (existing) {
      throw new Error('Candidate has already applied for this job');
    }

    const application = await prisma.application.create({
      data: {
        candidateId: input.candidateId,
        jobId: input.jobId,
        notes: input.notes,
        status: 'APPLIED',
      },
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            skills: true,
            experience: true,
            status: true,
          },
        },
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

    const applicantName = `${application.candidate.firstName} ${application.candidate.lastName}`.trim();
    const link = `/screening?applicationId=${encodeURIComponent(application.id)}&candidateId=${encodeURIComponent(application.candidateId)}&jobId=${encodeURIComponent(application.jobId)}`;
    if (job.createdBy) {
      notificationService
        .createNotification({
          userId: job.createdBy,
          title: `New Application: ${job.title}`,
          message: `${applicantName} applied for ${job.title}.`,
          type: 'INFO',
          link,
        })
        .catch(() => {});
    } else {
      notificationService
        .notifyRoles(['HR', 'RECRUITER'], {
          title: `New Application: ${job.title}`,
          message: `${applicantName} applied for ${job.title}.`,
          type: 'INFO',
          link,
        })
        .catch(() => {});
    }

    return parseCandidateSkills(application);
  }

  async getApplications(params: ApplicationFilterParams = {}) {
    const page = params.page || 1;
    const limit = params.limit || 10;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (params.jobId) where.jobId = params.jobId;
    if (params.candidateId) where.candidateId = params.candidateId;
    if (params.status) where.status = params.status;

    const [applications, total] = await Promise.all([
      prisma.application.findMany({
        where,
        skip,
        take: limit,
        orderBy: { appliedAt: 'desc' },
        include: {
          candidate: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              skills: true,
              experience: true,
              score: true,
              status: true,
              assessments: {
                where: { status: 'COMPLETED' },
                orderBy: [{ scorePercentage: 'desc' }, { completedAt: 'desc' }],
                take: 10,
                select: {
                  id: true,
                  jobId: true,
                  scorePercentage: true,
                  correctCount: true,
                  totalQuestions: true,
                  status: true,
                },
              },
            },
          },
          job: {
            select: {
              id: true,
              title: true,
              department: true,
              level: true,
              location: true,
              status: true,
            },
          },
          interviews: {
            orderBy: { scheduledDate: 'desc' },
            select: {
              id: true,
              status: true,
              feedbackScore: true,
              recommendation: true,
              updatedAt: true,
            },
          },
          _count: {
            select: { interviews: true },
          },
        },
      }),
      prisma.application.count({ where }),
    ]);

    return {
      applications: applications.map(parseCandidateSkills),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getApplicationById(id: string) {
    const application = await prisma.application.findUnique({
      where: { id },
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            location: true,
            resume: true,
            resumeText: true,
            linkedIn: true,
            portfolio: true,
            skills: true,
            experience: true,
            score: true,
            status: true,
          },
        },
        job: true,
        interviews: {
          include: {
            interviewer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: { scheduledDate: 'desc' },
        },
      },
    });

    if (!application) {
      throw new Error('Application not found');
    }

    return parseCandidateSkills(application);
  }

  async updateApplication(id: string, input: UpdateApplicationInput) {
    const existing = await prisma.application.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error('Application not found');
    }

    const updated = await prisma.application.update({
      where: { id },
      data: input,
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            skills: true,
          },
        },
        job: {
          select: {
            id: true,
            title: true,
            department: true,
          },
        },
      },
    });

    // Optionally synchronize candidate status if requested
    if (input.status) {
      await prisma.candidate.update({
        where: { id: existing.candidateId },
        data: { status: input.status },
      });
    }

    return parseCandidateSkills(updated);
  }

  async deleteApplication(id: string) {
    const existing = await prisma.application.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error('Application not found');
    }

    await prisma.application.delete({
      where: { id },
    });

    return { message: 'Application deleted successfully' };
  }
}

export default new ApplicationService();
