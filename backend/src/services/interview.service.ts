import { PrismaClient } from '@prisma/client';
import screeningService from './screening.service';
import emailService from './email.service';
import notificationService from './notification.service';

const prisma = new PrismaClient();

export interface ScheduleInterviewInput {
  candidateId?: string;
  jobId?: string;
  assessmentId?: string;
  applicationId?: string;
  interviewerId?: string;
  type?: string;
  scheduledDate: Date | string;
  duration?: number;
  meetingLink?: string;
  sendInviteEmail?: boolean;
}

export interface UpdateInterviewInput {
  interviewerId?: string;
  type?: string;
  scheduledDate?: Date | string;
  duration?: number;
  meetingLink?: string;
  status?: string;
}

export interface SubmitFeedbackInput {
  feedbackScore: number;
  technicalScore?: number;
  communicationScore?: number;
  problemSolvingScore?: number;
  recommendation?: 'STRONG_HIRE' | 'HIRE' | 'HOLD' | 'NO_HIRE';
  feedbackNotes: string;
}

export interface InterviewFilterParams {
  page?: number;
  limit?: number;
  interviewerId?: string;
  candidateId?: string;
  applicationId?: string;
  status?: string;
}

export interface GeneratePlaybookInput {
  candidateId: string;
  jobId?: string;
  applicationId?: string;
  interviewId?: string;
}

export type InterviewQuestionCategory = 'GAP_PROBE' | 'TECHNICAL_CORE' | 'SYSTEM_DESIGN' | 'BEHAVIORAL';
export type InterviewQuestionDifficulty = 'JUNIOR' | 'MID' | 'SENIOR' | 'LEAD';

export interface InterviewQuestion {
  id: string;
  category: InterviewQuestionCategory;
  targetSkill?: string;
  question: string;
  contextAndObjective: string;
  difficulty: InterviewQuestionDifficulty;
  expectedAnswerCriteria: string[];
  scoringRubric: {
    score1: string; // Unsatisfactory
    score3: string; // Competent / Baseline
    score5: string; // Exceptional / Deep Mastery
  };
  redFlags: string[];
  followUpProbes: string[];
}

export interface InterviewPlaybook {
  candidate: {
    id: string;
    name: string;
    email: string;
    experience: number;
    skills: string[];
  };
  job: {
    id: string;
    title: string;
    department: string;
    level: string;
    skills: string[];
  };
  screeningSummary: {
    score: number;
    matchPercentage: number;
    recommendation: string;
    skillsMatched: string[];
    skillsMissing: string[];
  };
  interviewerBriefing: string;
  recommendedTimeAllocation: {
    phase: string;
    minutes: number;
    focus: string;
  }[];
  questions: InterviewQuestion[];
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

export class InterviewService {
  async getAvailableInterviewers() {
    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        accountStatus: 'ACTIVE',
        role: { in: ['INTERVIEWER', 'HIRING_MANAGER', 'HR', 'RECRUITER', 'ADMIN'] },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        company: true,
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });

    // Prioritize dedicated INTERVIEWER accounts first, then panel-eligible roles
    const priority: Record<string, number> = {
      INTERVIEWER: 0,
      HIRING_MANAGER: 1,
      HR: 2,
      RECRUITER: 3,
      ADMIN: 4,
    };

    return users.sort((a, b) => (priority[a.role] ?? 9) - (priority[b.role] ?? 9));
  }

  async scheduleInterview(input: ScheduleInterviewInput) {
    let lockedCandidateId = input.candidateId;
    let lockedJobId = input.jobId;
    let resolvedAppId = input.applicationId;
    let verifiedSourceAssessment: any = null;

    // When scheduling directly from a completed Pre-Interview Skill Assessment, lock candidate & job role
    if (input.assessmentId) {
      const sourceAssessment = await ((prisma as any).skillAssessment?.findUnique?.({
        where: { id: input.assessmentId },
      }) ?? Promise.resolve(null));
      if (!sourceAssessment) {
        throw new Error('Assessment record not found.');
      }
      if (sourceAssessment.status !== 'COMPLETED') {
        throw new Error('Candidate has not completed this Pre-Interview Skill Assessment yet.');
      }
      if (Math.round(sourceAssessment.scorePercentage ?? 0) < 60) {
        throw new Error(
          `Candidate scored ${Math.round(sourceAssessment.scorePercentage ?? 0)}% on this assessment (minimum 60% required).`
        );
      }
      verifiedSourceAssessment = sourceAssessment;
      lockedCandidateId = sourceAssessment.candidateId;
      lockedJobId = sourceAssessment.jobId;
      if (!resolvedAppId && sourceAssessment.applicationId) {
        resolvedAppId = sourceAssessment.applicationId;
      }
    }

    let application: any = null;
    if (resolvedAppId) {
      application = await prisma.application.findUnique({
        where: { id: resolvedAppId },
      });
      if (!application) throw new Error('Application not found');
      if (lockedJobId && application.jobId !== lockedJobId) {
        throw new Error('Cannot change the target job role from the assessed requisition.');
      }
    } else if (lockedCandidateId && lockedJobId) {
      application = await prisma.application.findFirst({
        where: { candidateId: lockedCandidateId, jobId: lockedJobId },
      });
      if (!application) {
        application = await prisma.application.create({
          data: {
            candidateId: lockedCandidateId,
            jobId: lockedJobId,
            status: 'SCREENED',
            notes: 'Application auto-linked from eligible Pre-Interview Skill Assessment.',
          },
        });
      }
    }

    if (!application) {
      throw new Error('Application not found');
    }

    const candidateId = lockedCandidateId || application.candidateId;
    const effectiveApplicationId = application.id;
    // Validate candidate
    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
    });
    if (!candidate) throw new Error('Candidate not found');

    // Enforce Pre-Interview Skill Assessment completion & pass threshold (>= 60%)
    if (!verifiedSourceAssessment) {
      const completedAssessments = await ((prisma as any).skillAssessment?.findMany?.({
        where: {
          candidateId,
          status: 'COMPLETED',
        },
        orderBy: [{ scorePercentage: 'desc' }, { completedAt: 'desc' }],
      }) ?? Promise.resolve([]));

      if (!completedAssessments || completedAssessments.length === 0) {
        throw new Error(
          'Candidate has not completed a Pre-Interview Skill Assessment yet. Assign and wait for completion before scheduling an interview.'
        );
      }

      const eligibleForJob = completedAssessments.find(
        (a: any) => a.jobId === application.jobId && Math.round(a.scorePercentage ?? 0) >= 60
      );
      const anyEligible = completedAssessments.find(
        (a: any) => Math.round(a.scorePercentage ?? 0) >= 60
      );
      const jobMatched = completedAssessments.find((a: any) => a.jobId === application.jobId);
      const relevantAssessment = eligibleForJob || anyEligible || jobMatched || completedAssessments[0];
      const scorePct = Math.round(relevantAssessment?.scorePercentage ?? 0);
      if (scorePct < 60) {
        throw new Error(
          `Candidate scored ${scorePct}% on the Pre-Interview Skill Assessment (minimum 60% required to qualify for the interview round).`
        );
      }
    }

    // Validate interviewer or fallback to first active interviewer / user
    let interviewerId = input.interviewerId;
    if (!interviewerId) {
      const defaultInterviewer =
        (await prisma.user.findFirst({
          where: { role: 'INTERVIEWER', isActive: true, accountStatus: 'ACTIVE' },
        })) || (await prisma.user.findFirst({ where: { isActive: true } }));
      if (!defaultInterviewer) throw new Error('No interviewer available');
      interviewerId = defaultInterviewer.id;
    }

    const interviewer = await prisma.user.findUnique({
      where: { id: interviewerId },
    });
    if (!interviewer || interviewer.isActive === false) {
      throw new Error('Selected interviewer account is invalid or inactive');
    }

    const interview = await prisma.interview.create({
      data: {
        candidateId,
        applicationId: effectiveApplicationId,
        interviewerId,
        type: input.type || 'PHONE_SCREEN',
        scheduledDate: new Date(input.scheduledDate),
        duration: input.duration || 45,
        meetingLink: input.meetingLink,
        status: 'SCHEDULED',
      },
      include: {
        candidate: {
          select: { id: true, firstName: true, lastName: true, email: true, phone: true },
        },
        interviewer: {
          select: { id: true, firstName: true, lastName: true, email: true, role: true },
        },
        application: {
          include: {
            job: {
              select: { id: true, title: true, department: true, level: true },
            },
          },
        },
      },
    });

    // Update application and candidate status to INTERVIEWING
    await prisma.application.update({
      where: { id: effectiveApplicationId },
      data: { status: 'INTERVIEWING' },
    });

    await prisma.candidate.update({
      where: { id: candidateId },
      data: { status: 'INTERVIEWED' },
    });

    // Auto-dispatch calendar invite and notification email if requested
    if (input.sendInviteEmail !== false) {
      try {
        const candidateName = `${interview.candidate.firstName} ${interview.candidate.lastName}`;
        const interviewerName = `${interview.interviewer.firstName} ${interview.interviewer.lastName}`;
        const jobTitle = interview.application.job.title;
        const scheduledDateObj = new Date(interview.scheduledDate);

        await emailService.sendInterviewInvitation({
          candidate: {
            id: candidateId,
            name: candidateName,
            email: interview.candidate.email,
          },
          interviewer: {
            name: interviewerName,
            email: interview.interviewer.email,
            role: interview.interviewer.role || 'Senior Technical Interviewer',
          },
          job: {
            id: interview.application.job.id,
            title: jobTitle,
            department: interview.application.job.department,
            level: interview.application.job.level,
          },
          applicationId: effectiveApplicationId,
          interview: {
            id: interview.id,
            type: interview.type,
            scheduledDate: scheduledDateObj,
            durationMinutes: interview.duration || 45,
            meetingLink: interview.meetingLink || undefined,
          },
          ccInterviewer: true,
        });
      } catch (err) {
        console.warn('Failed to dispatch interview email invite automatically:', err);
      }
    }

    notificationService
      .createNotification({
        userId: interview.interviewer.id,
        title: `Interview Assigned: ${interview.candidate.firstName} ${interview.candidate.lastName}`,
        message: `${interview.type} interview for ${interview.application.job.title} scheduled on ${new Date(interview.scheduledDate).toLocaleDateString()}.`,
        type: 'INFO',
        link: '/interviews',
      })
      .catch(() => {});

    prisma.user
      .findFirst({ where: { candidateId } })
      .then((candUser) => {
        if (!candUser) return;
        return notificationService.createNotification({
          userId: candUser.id,
          title: `Interview Scheduled: ${interview.application.job.title}`,
          message: `Your ${interview.type} interview is scheduled for ${new Date(interview.scheduledDate).toLocaleString()}.`,
          type: 'SUCCESS',
          link: '/candidate/interviews',
        });
      })
      .catch(() => {});

    return interview;
  }

  async getInterviews(params: InterviewFilterParams = {}) {
    const page = params.page || 1;
    const limit = params.limit || 10;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (params.interviewerId) where.interviewerId = params.interviewerId;
    if (params.candidateId) where.candidateId = params.candidateId;
    if (params.applicationId) where.applicationId = params.applicationId;
    if (params.status) where.status = params.status;

    const [interviews, total] = await Promise.all([
      prisma.interview.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledDate: 'asc' },
        include: {
          candidate: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          interviewer: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          application: {
            include: {
              job: {
                select: { id: true, title: true, department: true },
              },
            },
          },
        },
      }),
      prisma.interview.count({ where }),
    ]);

    return {
      interviews,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getInterviewById(id: string) {
    const interview = await prisma.interview.findUnique({
      where: { id },
      include: {
        candidate: true,
        interviewer: {
          select: { id: true, firstName: true, lastName: true, email: true, role: true },
        },
        application: {
          include: {
            job: true,
          },
        },
      },
    });

    if (!interview) {
      throw new Error('Interview not found');
    }

    return interview;
  }

  async updateInterview(id: string, input: UpdateInterviewInput) {
    const existing = await prisma.interview.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error('Interview not found');
    }

    const { scheduledDate, ...rest } = input;
    const data: any = { ...rest };

    if (scheduledDate !== undefined) {
      data.scheduledDate = new Date(scheduledDate);
    }

    const updated = await prisma.interview.update({
      where: { id },
      data,
      include: {
        candidate: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        interviewer: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    return updated;
  }

  async submitFeedback(id: string, input: SubmitFeedbackInput) {
    const existing = await prisma.interview.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error('Interview not found');
    }

    const updated = await prisma.interview.update({
      where: { id },
      data: {
        feedbackScore: input.feedbackScore,
        technicalScore: input.technicalScore ?? null,
        communicationScore: input.communicationScore ?? null,
        problemSolvingScore: input.problemSolvingScore ?? null,
        recommendation: input.recommendation ?? null,
        feedbackNotes: input.feedbackNotes,
        status: 'COMPLETED',
      },
      include: {
        candidate: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        interviewer: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    return updated;
  }

  async deleteInterview(id: string) {
    const existing = await prisma.interview.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new Error('Interview not found');
    }

    await prisma.interview.delete({
      where: { id },
    });

    return { message: 'Interview deleted successfully' };
  }

  /**
   * AI-Powered Interview Question Generator & Assessment Playbook
   */
  async generateInterviewPlaybook(input: GeneratePlaybookInput): Promise<InterviewPlaybook> {
    const candidate = await prisma.candidate.findUnique({
      where: { id: input.candidateId },
    });
    if (!candidate) {
      throw new Error('Candidate not found');
    }

    // Resolve Job Requisition
    let targetJobId = input.jobId;
    if (!targetJobId && input.interviewId) {
      const interview = await prisma.interview.findUnique({
        where: { id: input.interviewId },
        include: { application: true },
      });
      if (interview?.application?.jobId) {
        targetJobId = interview.application.jobId;
      }
    }

    if (!targetJobId && input.applicationId) {
      const application = await prisma.application.findUnique({
        where: { id: input.applicationId },
      });
      if (application?.jobId) {
        targetJobId = application.jobId;
      }
    }

    if (!targetJobId) {
      // Find candidate's latest application
      const latestApp = await prisma.application.findFirst({
        where: { candidateId: input.candidateId },
        orderBy: { appliedAt: 'desc' },
      });
      if (latestApp?.jobId) {
        targetJobId = latestApp.jobId;
      }
    }

    if (!targetJobId) {
      // Fallback to first available job in the database
      const firstJob = await prisma.job.findFirst();
      if (!firstJob) {
        throw new Error('No job requisition found to generate interview playbook against');
      }
      targetJobId = firstJob.id;
    }

    const job = await prisma.job.findUnique({
      where: { id: targetJobId },
    });
    if (!job) {
      throw new Error('Job not found');
    }

    // Fetch or execute screening result to get accurate matched/missing skills
    let screening = await prisma.screeningResult.findUnique({
      where: {
        candidateId_jobId: {
          candidateId: candidate.id,
          jobId: job.id,
        },
      },
    });

    if (!screening) {
      // Screen on the fly
      screening = await screeningService.screenCandidate({
        candidateId: candidate.id,
        jobId: job.id,
      });
    }

    const skillsMatched = parseJSONSafely(screening?.skillsMatched);
    const skillsMissing = parseJSONSafely(screening?.skillsMissing);
    const candidateSkills = parseJSONSafely(candidate.skills);
    const jobSkills = parseJSONSafely(job.skills);
    const candidateExp = candidate.experience || 0;

    // Seniority mapping
    const norm = (s: string) => s.toLowerCase().trim();
    const jobLevelNorm = norm(job.level || 'Mid');
    let difficulty: InterviewQuestionDifficulty = 'MID';
    if (jobLevelNorm.includes('lead') || jobLevelNorm.includes('principal') || jobLevelNorm.includes('architect') || jobLevelNorm.includes('exec')) {
      difficulty = 'LEAD';
    } else if (jobLevelNorm.includes('senior')) {
      difficulty = 'SENIOR';
    } else if (jobLevelNorm.includes('junior') || jobLevelNorm.includes('entry')) {
      difficulty = 'JUNIOR';
    }

    const questions: InterviewQuestion[] = [];
    let qCount = 1;

    // =========================================================================
    // 1. GAP PROBE QUESTIONS (Targeting skillsMissing from screening)
    // =========================================================================
    const topMissing = skillsMissing.slice(0, 4);
    if (topMissing.length > 0) {
      for (const missingSkill of topMissing) {
        const gapQ = this.synthesizeGapProbeQuestion(missingSkill, difficulty, qCount++);
        questions.push(gapQ);
      }
    } else {
      // If no missing skills detected, generate a growth/edge-case probe
      questions.push({
        id: `q-${qCount++}`,
        category: 'GAP_PROBE',
        targetSkill: 'Emerging Technologies & Adaptability',
        question: `You have strong direct alignment with all core skills in our stack. Can you describe a critical technology or paradigm shift you recently had to master from scratch, and how you validated its reliability for production?`,
        contextAndObjective: 'Candidate possesses comprehensive coverage of listed skills. This question assesses learning velocity, critical evaluation of new tools, and resilience in unchartered technical areas.',
        difficulty,
        expectedAnswerCriteria: [
          'Demonstrates a structured approach to researching, prototyping, and benchmarking new tech.',
          'Articulates clear criteria for why the technology was chosen over established alternatives.',
          'Describes testing, failure mode analysis, and production rollout strategies.',
        ],
        scoringRubric: {
          score1: 'Relies on superficial hype; unable to explain technical tradeoffs or failure modes.',
          score3: 'Solid structured methodology for adopting and testing new tools in controlled environments.',
          score5: 'Exceptional rigor; created proof-of-concept benchmarks, established team standards, and mitigated risk.',
        },
        redFlags: [
          'Adopts bleeding-edge tools without evaluating operational overhead or maintainability.',
          'Struggles to articulate concrete failure modes or rollout precautions.',
        ],
        followUpProbes: [
          'What was the biggest unexpected gotcha or limitation you encountered during that adoption?',
          'How did you transfer knowledge and onboard the rest of the engineering team?',
        ],
      });
    }

    // =========================================================================
    // 2. TECHNICAL CORE QUESTIONS (Deep dive into core skills & requirements)
    // =========================================================================
    const coreSkillsToProbe = Array.from(new Set([...skillsMatched, ...jobSkills])).slice(0, 3);
    for (const skill of coreSkillsToProbe) {
      const techQ = this.synthesizeTechnicalCoreQuestion(skill, difficulty, job.title, qCount++);
      questions.push(techQ);
    }

    // =========================================================================
    // 3. SYSTEM DESIGN & ARCHITECTURE SCENARIOS
    // =========================================================================
    const systemDesignQ = this.synthesizeSystemDesignQuestion(job.title, job.department, difficulty, qCount++);
    questions.push(systemDesignQ);

    // =========================================================================
    // 4. BEHAVIORAL & CULTURE ALIGNMENT
    // =========================================================================
    const behavioralQ = this.synthesizeBehavioralQuestion(difficulty, qCount++);
    questions.push(behavioralQ);

    // =========================================================================
    // Interviewer Briefing & Time Breakdown Synthesis
    // =========================================================================
    const scoreVal = screening?.score ?? 75;
    const matchPct = screening?.matchPercentage ?? 75;
    const recText = (screening?.recommendation || 'CONSIDER').replace(/_/g, ' ');

    const interviewerBriefing = [
      `Candidate ${candidate.firstName} ${candidate.lastName} (${candidateExp} years experience) is evaluated for "${job.title}" (${job.level || ''} / ${job.department || ''}).`,
      `AI Screening Fit Score: ${scoreVal}% (${matchPct}% match rate - ${recText}).`,
      skillsMatched.length > 0
        ? `Primary verified strengths: ${skillsMatched.slice(0, 5).join(', ')}.`
        : `Candidate has broad transferable skills.`,
      skillsMissing.length > 0
        ? `Identified skill gap focus areas: ${skillsMissing.slice(0, 4).join(', ')}. Use the GAP PROBE section to test conceptual depth, analogous tooling, and onboarding velocity.`
        : `Candidate covers all explicit skill criteria. Focus on architectural depth and leadership nuance.`,
    ].join(' ');

    const recommendedTimeAllocation = [
      { phase: '1. Welcome & Candidate Context', minutes: 5, focus: 'Set rapport, overview role expectations, candidate 2-min intro.' },
      { phase: '2. Targeted Skill Gap Probes', minutes: 15, focus: 'Evaluate missing/unverified competencies identified by AI screening.' },
      { phase: '3. Technical Core & Code Depth', minutes: 15, focus: 'Deep dive into candidate claimed core strengths and problem solving.' },
      { phase: '4. System Design & Architecture', minutes: 15, focus: 'Test scalability, tradeoffs, failure modes, and technical maturity.' },
      { phase: '5. Behavioral & Culture Nuance', minutes: 5, focus: 'STAR-format review of cross-functional alignment and accountability.' },
      { phase: '6. Candidate Q&A & Next Steps', minutes: 5, focus: 'Answer candidate questions, discuss team vision, and clarify timeline.' },
    ];

    return {
      candidate: {
        id: candidate.id,
        name: `${candidate.firstName} ${candidate.lastName}`,
        email: candidate.email,
        experience: candidateExp,
        skills: candidateSkills,
      },
      job: {
        id: job.id,
        title: job.title,
        department: job.department,
        level: job.level,
        skills: jobSkills,
      },
      screeningSummary: {
        score: scoreVal,
        matchPercentage: matchPct,
        recommendation: screening?.recommendation || 'CONSIDER',
        skillsMatched,
        skillsMissing,
      },
      interviewerBriefing,
      recommendedTimeAllocation,
      questions,
    };
  }

  // =========================================================================
  // Question Synthesis Helpers
  // =========================================================================

  private synthesizeGapProbeQuestion(skill: string, difficulty: InterviewQuestionDifficulty, index: number): InterviewQuestion {
    const s = skill.toLowerCase();

    if (s.includes('docker') || s.includes('container')) {
      return {
        id: `gap-${index}`,
        category: 'GAP_PROBE',
        targetSkill: skill,
        question: `Our stack relies heavily on Docker and containerized deployment workflows, which wasn't prominently featured on your resume. How would you design a multi-stage Dockerfile for a production Node.js or Next.js service to minimize image size, ensure security, and optimize layer caching?`,
        contextAndObjective: `Screening identified ${skill} as a missing qualification. This question probes container fundamentals, production security best practices, and build optimization.`,
        difficulty,
        expectedAnswerCriteria: [
          'Mentions multi-stage builds separating build tools/dependencies from the lean runtime image.',
          'Explains non-root user execution (e.g. USER node) for security hardening.',
          'Orders Docker instructions (package.json before source code) to leverage build cache effectively.',
          'Discusses .dockerignore and handling environment secrets properly.',
        ],
        scoringRubric: {
          score1: 'Has never used Docker or only runs pre-built images without understanding Dockerfiles.',
          score3: 'Understands basic Dockerfile commands, build/run steps, and general purpose of containers.',
          score5: 'Deep mastery: detailed multi-stage builds, alpine/distroless bases, layer optimization, and rootless security.',
        },
        redFlags: [
          'Running containers as root in production without awareness of security risks.',
          'Copying entire repository including node_modules and .env secrets into final image.',
        ],
        followUpProbes: [
          'How do you debug a failing container inside a production Kubernetes or ECS cluster?',
          'What strategy do you use for passing runtime environment variables vs build-time arguments?',
        ],
      };
    }

    if (s.includes('kubernetes') || s.includes('k8s')) {
      return {
        id: `gap-${index}`,
        category: 'GAP_PROBE',
        targetSkill: skill,
        question: `The job requisition lists Kubernetes for cluster orchestration. Can you explain how you would configure pod health checks (liveness vs. readiness probes) and rolling update strategies to guarantee zero-downtime deployments?`,
        contextAndObjective: `Diagnoses whether the candidate has practical Kubernetes knowledge or can relate to container orchestration lifecycle concepts.`,
        difficulty,
        expectedAnswerCriteria: [
          'Clear distinction between liveness (restarting hung pods) and readiness (routing traffic only when ready).',
          'Explains maxSurge and maxUnavailable settings during rolling updates.',
          'Discusses graceful shutdown handling (SIGTERM, draining connections).',
          'Mentions resource requests and limits for scheduler stability.',
        ],
        scoringRubric: {
          score1: 'Unclear on what Kubernetes does beyond running Docker containers.',
          score3: 'Understands Deployments, Services, Ingress, and basic pod lifecycle.',
          score5: 'Expert in zero-downtime deployments, HPA, PodDisruptionBudgets, and ingress routing.',
        },
        redFlags: [
          'Confusing liveness with readiness probes, leading to cascading cluster restart loops.',
          'No concept of resource limits leading to OOMKilled worker nodes.',
        ],
        followUpProbes: [
          'What happens if a liveness probe fails during a high-load traffic spike?',
          'Have you managed Helm charts or Kustomize templates?',
        ],
      };
    }

    if (s.includes('aws') || s.includes('cloud') || s.includes('gcp') || s.includes('azure')) {
      return {
        id: `gap-${index}`,
        category: 'GAP_PROBE',
        targetSkill: skill,
        question: `The requisition requires hands-on cloud infrastructure experience (${skill}). Can you walk us through how you would architect a secure, auto-scaling backend API with database connectivity, least-privilege IAM roles, and secret management?`,
        contextAndObjective: `Tests cloud architecture fundamentals, infrastructure-as-code, and security practices.`,
        difficulty,
        expectedAnswerCriteria: [
          'VPC subnet segregation (public subnets for load balancers, private for compute/DB).',
          'Least privilege IAM permissions per service rather than root/admin keys.',
          'Secret managers (AWS Secrets Manager / SSM) instead of hardcoded config.',
          'Auto-scaling based on CPU/memory/request metrics.',
        ],
        scoringRubric: {
          score1: 'Hardcodes credentials in code or only knows how to click in the cloud web console.',
          score3: 'Competent in core cloud services (EC2/ECS, S3, RDS, IAM, CloudWatch) and VPC basics.',
          score5: 'Architects fault-tolerant, multi-AZ systems using Terraform/CDK with rigorous security governance.',
        },
        redFlags: [
          'Putting database instances in public subnets with 0.0.0.0/0 ingress.',
          'Lack of awareness of cloud cost drivers and IAM security policies.',
        ],
        followUpProbes: [
          'How do you manage Infrastructure as Code and prevent configuration drift?',
          'What monitoring and alerting metrics would you set up in CloudWatch/Datadog?',
        ],
      };
    }

    if (s.includes('typescript')) {
      return {
        id: `gap-${index}`,
        category: 'GAP_PROBE',
        targetSkill: skill,
        question: `TypeScript is a primary requirement for this role. Can you explain how you use discriminated unions, generics, and utility types (like Record, Pick, or ReturnType) to enforce compile-time safety across API boundaries?`,
        contextAndObjective: `Assesses depth of TypeScript knowledge vs basic JavaScript typing.`,
        difficulty,
        expectedAnswerCriteria: [
          'Explains how tagged unions enable exhaustive switch/if checks.',
          'Uses generic type constraints (T extends object) effectively.',
          'Validates runtime inputs with Zod/Yup while inferring TypeScript types.',
          'Avoids `any` by leveraging `unknown`, type guards, and assertion functions.',
        ],
        scoringRubric: {
          score1: 'Uses `any` everywhere and views TypeScript purely as an annoyance.',
          score3: 'Comfortable writing interfaces, types, basic generics, and type guards.',
          score5: 'Master of advanced type system features, mapped types, conditional types, and schema validation.',
        },
        redFlags: ['Heavy reliance on `any` or `as unknown as Type` type-casting assertions.'],
        followUpProbes: [
          'How do you enforce exhaustive type checking on a Redux/useReducer action union?',
          'How do you share types between frontend and backend in a monorepo?',
        ],
      };
    }

    if (s.includes('graphql')) {
      return {
        id: `gap-${index}`,
        category: 'GAP_PROBE',
        targetSkill: skill,
        question: `We use GraphQL for flexible client data fetching. How do you resolve the classic N+1 query problem in GraphQL resolvers, and how do you implement rate limiting or query complexity analysis?`,
        contextAndObjective: `Probes GraphQL resolver mechanics, performance bottlenecks, and API security.`,
        difficulty,
        expectedAnswerCriteria: [
          'DataLoader pattern for batching and caching database lookups.',
          'Query complexity calculation and depth limiting to prevent DoS attacks.',
          'Persisted queries for caching and performance optimization.',
        ],
        scoringRubric: {
          score1: 'Unaware of resolver execution model and how nested queries trigger N+1 DB calls.',
          score3: 'Explains DataLoader batching and basic schema design with query/mutation types.',
          score5: 'In-depth mastery of federation, query cost analysis, schema stitching, and caching layers.',
        },
        redFlags: ['Directly executing SQL queries in nested child resolvers without batching.'],
        followUpProbes: [
          'How do you handle schema versioning and deprecating fields without breaking clients?',
        ],
      };
    }

    if (s.includes('python')) {
      return {
        id: `gap-${index}`,
        category: 'GAP_PROBE',
        targetSkill: skill,
        question: `Python is listed in the job requirements. Can you explain the difference between concurrency models in Python (GIL, threading, multiprocessing, and asyncio), and when you would choose each for an I/O-bound vs CPU-bound task?`,
        contextAndObjective: `Validates candidate's comprehension of Python internals, performance characteristics, and modern async patterns.`,
        difficulty,
        expectedAnswerCriteria: [
          'Explains the Global Interpreter Lock (GIL) and its effect on CPU-bound threads.',
          'Recommends multiprocessing or Celery for CPU-intensive parallel processing.',
          'Recommends asyncio or threads for high-volume I/O-bound network/database requests.',
        ],
        scoringRubric: {
          score1: 'Unaware of the GIL or assumes Python threads run CPU tasks in parallel on multi-core.',
          score3: 'Understands asyncio event loop, generators, and standard threading vs multiprocessing.',
          score5: 'Deep comprehension of memory management, typing, C-extensions, and async performance tuning.',
        },
        redFlags: ['Blocking the main asyncio event loop with synchronous sleep or heavy computation.'],
        followUpProbes: [
          'How do you manage virtual environments, dependency locking, and package publishing?',
        ],
      };
    }

    // Default dynamic fallback for any other missing skill
    return {
      id: `gap-${index}`,
      category: 'GAP_PROBE',
      targetSkill: skill,
      question: `Our screening indicated that your experience with "${skill}" was not explicitly highlighted. Can you walk us through any hands-on exposure or analogous technologies you have worked with, and how you would ramp up to production proficiency in "${skill}"?`,
      contextAndObjective: `Targeted diagnostic question to verify candidate's transferable knowledge, conceptual grasp, and self-directed onboarding approach for ${skill}.`,
      difficulty,
      expectedAnswerCriteria: [
        `Articulates the core problem "${skill}" solves in modern software architecture.`,
        'Draws clear parallels to alternative or related tools previously mastered.',
        'Demonstrates an agile, structured strategy for rapid skill acquisition and test-driven ramp up.',
      ],
      scoringRubric: {
        score1: `Admits zero familiarity with "${skill}" and offers no transferable concepts or learning plan.`,
        score3: `Understands the fundamental purpose of "${skill}" and explains how past experience translates.`,
        score5: `Strong conceptual fluency; provides concrete examples of rapid technology ramp-up and production deployment.`,
      },
      redFlags: [
        `Dismissive of "${skill}" or defensive about missing experience.`,
        'Claims expert knowledge but fails to explain basic terminology or use cases.',
      ],
      followUpProbes: [
        `What tools or frameworks in your current stack have the most overlap with ${skill}?`,
        `How would you validate that your implementation following ${skill} is secure and performant?`,
      ],
    };
  }

  private synthesizeTechnicalCoreQuestion(skill: string, difficulty: InterviewQuestionDifficulty, jobTitle: string, index: number): InterviewQuestion {
    const s = skill.toLowerCase();

    if (s.includes('react') || s.includes('next')) {
      return {
        id: `tech-${index}`,
        category: 'TECHNICAL_CORE',
        targetSkill: skill,
        question: `In modern React 18 and Next.js App Router, how do you decide between React Server Components (RSC) and Client Components? Walk us through how data fetching, bundle size optimization, and client interactivity interact in this model.`,
        contextAndObjective: `Evaluates modern React/Next.js mental model, understanding of server vs client boundaries, streaming SSR, and performance optimization.`,
        difficulty,
        expectedAnswerCriteria: [
          'Server Components for data fetching, backend security, and zero bundle impact.',
          'Client Components reserved for interactivity, state (useState/useEffect), and browser APIs.',
          'Composition pattern: passing Server Components as children to Client Components.',
          'Explains streaming with Suspense and avoiding waterfall requests.',
        ],
        scoringRubric: {
          score1: 'Adds `"use client"` at the top of every file without understanding the architectural difference.',
          score3: 'Understands basic RSC vs Client component boundaries and data fetching patterns.',
          score5: 'Deep mastery of server actions, optimistic UI updates, streaming SSR, and cache revalidation strategies.',
        },
        redFlags: [
          'Assuming Server Components re-render on the browser on every state change.',
          'Fetching sensitive API keys in Client Components.',
        ],
        followUpProbes: [
          'How do you manage client-side state caching across route transitions (e.g. React Query / Zustand)?',
          'How does Next.js handle data cache revalidation on demand?',
        ],
      };
    }

    if (s.includes('node') || s.includes('express')) {
      return {
        id: `tech-${index}`,
        category: 'TECHNICAL_CORE',
        targetSkill: skill,
        question: `How does the Node.js event loop handle asynchronous I/O, timers, and microtasks? How do you prevent event loop blocking in high-throughput API services handling concurrent requests?`,
        contextAndObjective: `Tests core Node.js runtime mechanics, performance profiling, and asynchronous execution order.`,
        difficulty,
        expectedAnswerCriteria: [
          'Phases of the event loop (timers, pending callbacks, poll, check, close).',
          'Microtask queue priority (process.nextTick, Promise resolution) before the next phase.',
          'Offloading CPU-heavy tasks (crypto, image resizing, large JSON parsing) to Worker Threads or external queues.',
          'Connection pooling and backpressure handling in streams.',
        ],
        scoringRubric: {
          score1: 'Believes Node.js is multi-threaded by default or has no idea what the event loop is.',
          score3: 'Explains async/await, non-blocking I/O, and distinguishes microtasks from macrotasks.',
          score5: 'Exhaustive comprehension of libuv, thread pool sizing, profiling event loop lag, and memory leak diagnosis.',
        },
        redFlags: [
          'Using synchronous file or crypto methods (`fs.readFileSync`) in express route handlers.',
          'Uncontrolled unbounded arrays causing memory leaks.',
        ],
        followUpProbes: [
          'How do you diagnose and track down a memory leak in a running Node.js production service?',
          'What is the difference between `setImmediate()` and `process.nextTick()`?',
        ],
      };
    }

    if (s.includes('postgres') || s.includes('sql') || s.includes('prisma') || s.includes('database')) {
      return {
        id: `tech-${index}`,
        category: 'TECHNICAL_CORE',
        targetSkill: skill,
        question: `How do you analyze and optimize a slow query in PostgreSQL? Explain how you use EXPLAIN ANALYZE, when to choose composite vs partial vs GIN indexes, and how you manage database transaction isolation levels to prevent race conditions.`,
        contextAndObjective: `Probes database indexing, execution plan analysis, transaction locking, and ORM query efficiency.`,
        difficulty,
        expectedAnswerCriteria: [
          'Reads EXPLAIN ANALYZE (Seq Scan vs Index Scan, execution time, buffers).',
          'Composite index column ordering (equality columns first, range columns last).',
          'ACID transaction isolation (Read Committed, Repeatable Read, Serializable).',
          'Mitigates N+1 query overhead in ORMs via eager loading / batching.',
        ],
        scoringRubric: {
          score1: 'Believes adding an index to every single column fixes all performance problems.',
          score3: 'Comfortable reading EXPLAIN output, creating B-tree indexes, and writing transactions.',
          score5: 'Expert in query planner internals, lock contention resolution, connection pooling (PgBouncer), and schema migrations.',
        },
        redFlags: [
          'Ignoring the write-penalty and disk overhead of excessive indexes.',
          'Not understanding how table locks can cause full API outages during schema migrations.',
        ],
        followUpProbes: [
          'How do you perform zero-downtime database migrations when altering a table with 50M rows?',
          'When would you use optimistic locking with a version column vs pessimistic SELECT FOR UPDATE?',
        ],
      };
    }

    // Default Technical Core for other skills
    return {
      id: `tech-${index}`,
      category: 'TECHNICAL_CORE',
      targetSkill: skill,
      question: `Given your demonstrated experience in "${skill}", can you walk us through a complex, production-critical feature you engineered using "${skill}"? What technical bottlenecks or architectural tradeoffs did you navigate?`,
      contextAndObjective: `Validates candidate's depth of practical experience, problem-solving capability, and technical ownership in ${skill}.`,
      difficulty,
      expectedAnswerCriteria: [
        `Demonstrates deep idiomatic mastery of "${skill}".`,
        'Articulates clear technical tradeoffs (speed vs maintainability, memory vs compute).',
        'Describes robust automated testing and observability practices.',
      ],
      scoringRubric: {
        score1: 'Gives superficial textbook definitions without authentic real-world engineering depth.',
        score3: 'Clear explanation of a real system, explaining decisions and standard design patterns.',
        score5: 'Outstanding engineering leadership: discusses scale challenges, edge cases, metrics, and long-term maintainability.',
      },
      redFlags: [
        'Inability to discuss tradeoffs or errors encountered during development.',
        'Blaming other team members for architectural flaws.',
      ],
      followUpProbes: [
        'If you had to re-architect that solution today, what would you do differently?',
        'How did you benchmark and measure performance improvements?',
      ],
    };
  }

  private synthesizeSystemDesignQuestion(jobTitle: string, department: string, difficulty: InterviewQuestionDifficulty, index: number): InterviewQuestion {
    return {
      id: `arch-${index}`,
      category: 'SYSTEM_DESIGN',
      targetSkill: 'Scalable Systems Architecture & Distributed Design',
      question: `Design a high-concurrency, real-time event processing and notification engine for our platform (e.g. processing 10,000 resume parsing and AI scoring jobs per minute). How would you structure the ingest API, message queues, worker tier, caching, idempotency, and database persistence to guarantee sub-second updates with zero data loss?`,
      contextAndObjective: `Seniority-calibrated architectural exercise evaluating distributed systems concepts, asynchronous processing, fault tolerance, and data consistency.`,
      difficulty,
      expectedAnswerCriteria: [
        'Decoupled ingestion layer using message brokers (Kafka, RabbitMQ, SQS, or Redis Streams).',
        'Idempotency keys and deduplication to prevent double-processing on network retries.',
        'Dead letter queues (DLQ) and exponential backoff retry strategies for worker failures.',
        'Database write optimization (batching, partitioning, read replicas) and Redis caching.',
        'Real-time client updates via WebSockets or Server-Sent Events (SSE).',
        'End-to-end observability (OpenTelemetry tracing, Prometheus metrics, structured logs).',
      ],
      scoringRubric: {
        score1: 'Designs a monolithic, synchronous single-server architecture that blocks HTTP requests during heavy AI/IO workloads.',
        score3: 'Proposes a standard async worker pattern with message queue, DB, and cache, with basic error handling.',
        score5: 'Comprehensive enterprise architecture covering backpressure, circuit breakers, data partitioning, zero-downtime failover, and exact idempotency semantics.',
      },
      redFlags: [
        'Processing long-running AI or I/O tasks synchronously in the HTTP request/response loop.',
        'No strategy for handling worker crashes or poisoned messages (missing DLQ).',
        'Single points of failure across the database or queue tiers.',
      ],
      followUpProbes: [
        'How would your architecture gracefully handle a sudden 10x traffic spike during a major hiring campaign?',
        'How do you ensure data privacy and compliance (e.g., GDPR/SOC2) when persisting resume and screening data across queues and caches?',
      ],
    };
  }

  private synthesizeBehavioralQuestion(difficulty: InterviewQuestionDifficulty, index: number): InterviewQuestion {
    return {
      id: `beh-${index}`,
      category: 'BEHAVIORAL',
      targetSkill: 'Engineering Culture, Conflict Resolution & Leadership',
      question: `Describe a situation where you had a strong disagreement with a peer, tech lead, or product manager regarding technical direction, architectural design, or delivery timelines. How did you advocate for your point of view, resolve the conflict, and ensure alignment across the team?`,
      contextAndObjective: `Evaluates communication maturity, constructive conflict resolution, empathy, and ability to commit to team outcomes using the STAR framework.`,
      difficulty,
      expectedAnswerCriteria: [
        'Uses objective data, prototypes, or benchmarks rather than emotional arguments.',
        'Demonstrates active listening and empathy for product, business, or operational constraints.',
        'Shows ability to disagree and commit constructively once a decision is finalized.',
        'Shares a genuine outcome with retrospective learning.',
      ],
      scoringRubric: {
        score1: 'Blames others, shows passive-aggressive tendencies, or insists on their way without compromise.',
        score3: 'Articulates a professional disagreement resolved through standard meeting discussion and compromise.',
        score5: 'Exemplary leadership: transformed a contentious debate into a shared technical standard using data, prototypes, and respectful alignment.',
      },
      redFlags: [
        'Displays ego or disdain for product managers, junior engineers, or business priorities.',
        'Claims they have never had a disagreement with anyone in their career.',
      ],
      followUpProbes: [
        'If the team ultimately decided against your proposal, how did you maintain motivation and execute on the chosen path?',
        'How do you foster an environment where team members feel safe challenging architectural assumptions?',
      ],
    };
  }
}

export default new InterviewService();

