import crypto from 'crypto';
import prisma from '@config/prisma';
import config from '@config/index';
import emailService from '@services/email.service';
import notificationService from '@services/notification.service';
import auditService from '@services/audit.service';

export interface AssessmentQuestion {
  id: string;
  skill: string;
  difficulty: 'ENTRY' | 'MID' | 'SENIOR' | 'LEAD';
  category: 'CODING_LOGIC' | 'ARCHITECTURE' | 'CORE_CONCEPT' | 'DEBUGGING';
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const QUESTION_BANK: AssessmentQuestion[] = [
  {
    id: 'js-event-loop',
    skill: 'JavaScript',
    difficulty: 'MID',
    category: 'CODING_LOGIC',
    prompt: 'What is the output order of the following JavaScript snippet?',
    codeSnippet: `console.log('A');\nsetTimeout(() => console.log('B'), 0);\nPromise.resolve().then(() => console.log('C'));\nconsole.log('D');`,
    options: ['A, B, C, D', 'A, D, C, B', 'A, D, B, C', 'C, A, D, B'],
    correctIndex: 1,
    explanation: 'Synchronous logs (A, D) run first, then microtasks (Promise -> C), then macrotasks (setTimeout -> B).',
  },
  {
    id: 'ts-discriminated-union',
    skill: 'TypeScript',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'Which TypeScript feature allows exhaustive compile-time checking of every branch in a union type switch statement?',
    options: [
      'Assigning the default branch variable to the `never` type',
      'Using `any` in the switch default branch',
      'Enabling `suppressImplicitAnyIndexErrors`',
      'Replacing unions with `Record<string, unknown>`',
    ],
    correctIndex: 0,
    explanation: 'Assigning an unhandled discriminated union case to `never` causes a compile error whenever a union member is missed.',
  },
  {
    id: 'react-stale-closure',
    skill: 'React',
    difficulty: 'MID',
    category: 'DEBUGGING',
    prompt: 'In React, calling `setCount(count + 1)` three times inside the same click handler updates `count` by 1 instead of 3. What fixes this?',
    options: [
      'Pass a functional updater: `setCount(prev => prev + 1)`',
      'Wrap the calls inside `useMemo`',
      'Move `useState` outside the component',
      'Add `count` to `React.memo`',
    ],
    correctIndex: 0,
    explanation: 'Functional state updates queue transformations against the latest pending state rather than the stale render closure.',
  },
  {
    id: 'node-backpressure',
    skill: 'Node.js',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'When streaming a 2 GB file from disk to an HTTP response in Node.js, why is `stream.pipe(res)` preferred over reading into memory?',
    options: [
      'It compiles chunks ahead of time with V8',
      'It respects backpressure so slow consumers do not exhaust server heap memory',
      'It bypasses TCP congestion control',
      'It converts Buffers automatically into JSON',
    ],
    correctIndex: 1,
    explanation: '`pipe()` pauses reading from the source stream whenever the writable destination buffer is full.',
  },
  {
    id: 'sql-index-selectivity',
    skill: 'PostgreSQL',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'For frequent queries filtering `WHERE status = ? AND created_at >= ? ORDER BY created_at DESC`, which composite index order is optimal?',
    options: [
      '`(created_at, status)` because range columns always come first',
      '`(status, created_at DESC)` placing equality predicates before range/sort columns',
      'Two separate single-column indexes are always faster than one composite index',
      'Hash index on `created_at` only',
    ],
    correctIndex: 1,
    explanation: 'In B-tree composite indexes, equality columns (`status`) precede range/order columns (`created_at`) to narrow the scan range.',
  },
  {
    id: 'sql-n-plus-one',
    skill: 'SQL',
    difficulty: 'ENTRY',
    category: 'DEBUGGING',
    prompt: 'What causes the "N+1 query problem" in ORM-backed APIs and how is it best resolved?',
    options: [
      'Missing HTTPS headers; resolved via CORS middleware',
      'Fetching a parent list (1 query) and looping per row to fetch children (N queries); resolved with eager `JOIN` / `include` batching',
      'Storing JSON strings in VARCHAR columns; resolved by switching to SQLite',
      'Using connection pooling with > 10 connections',
    ],
    correctIndex: 1,
    explanation: 'Batching child lookups with `IN (...)` or `JOIN` collapses N+1 round trips into 1–2 queries.',
  },
  {
    id: 'python-mutable-default',
    skill: 'Python',
    difficulty: 'MID',
    category: 'CODING_LOGIC',
    prompt: 'What happens when `def add_item(x, items=[]): items.append(x); return items` is called twice: `add_item(1)` then `add_item(2)`?',
    options: [
      'Returns `[1]` then `[2]`',
      'Raises `TypeError` on the second call',
      'Returns `[1]` then `[1, 2]` because default list objects are created once at function definition time',
      'Returns `[2]` both times',
    ],
    correctIndex: 2,
    explanation: 'Python evaluates default mutable arguments once when `def` executes; use `items=None` and initialize inside the function.',
  },
  {
    id: 'java-spring-transactional',
    skill: 'Java',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'In Spring Boot, calling a `@Transactional` method from another method inside the **same** bean (`this.saveAudit()`) fails to open a new transaction. Why?',
    options: [
      'Spring proxies wrap external calls through the proxy instance; self-invocation bypasses the AOP proxy',
      '`@Transactional` only works on `static` methods',
      'JVM garbage collection clears transaction locks inside the same class',
      'Hibernate disables transactions on void methods',
    ],
    correctIndex: 0,
    explanation: 'Spring AOP uses dynamic proxies; internal `this.` calls invoke the target directly rather than going through the proxy.',
  },
  {
    id: 'docker-multistage',
    skill: 'Docker',
    difficulty: 'MID',
    category: 'ARCHITECTURE',
    prompt: 'What is the primary benefit of using a multi-stage Dockerfile (`AS builder` -> slim runtime image) for Node/Java/Go services?',
    options: [
      'Allows running multiple kernels inside one container',
      'Excludes build toolchains and dev dependencies from the final image, cutting size and attack surface',
      'Eliminates the need for environment variables',
      'Automatically scales replicas without Kubernetes',
    ],
    correctIndex: 1,
    explanation: 'Copying only compiled artifacts into a minimal runtime stage keeps container images lean and secure.',
  },
  {
    id: 'k8s-readiness-liveness',
    skill: 'Kubernetes',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'When should a Kubernetes `readinessProbe` fail while `livenessProbe` continues passing?',
    options: [
      'When the process deadlocked permanently and must be killed',
      'When a pod is temporarily overloaded or waiting on a downstream dependency and should stop receiving Service traffic without restarting',
      'Never; both probes must always share the same endpoint and fail together',
      'Only during Docker image pull',
    ],
    correctIndex: 1,
    explanation: 'Failing readiness removes the pod from Service endpoints gracefully while avoiding unnecessary container restarts.',
  },
  {
    id: 'aws-idempotency',
    skill: 'AWS',
    difficulty: 'SENIOR',
    category: 'ARCHITECTURE',
    prompt: 'How do you prevent duplicate charges or duplicate records when an HTTP client or SQS consumer retries a `POST` request?',
    options: [
      'Disable retries completely at the load balancer',
      'Require a client-generated `Idempotency-Key` stored atomically with the operation result',
      'Increase CPU limits on the API gateway',
      'Use HTTP GET for state-changing mutations',
    ],
    correctIndex: 1,
    explanation: 'Storing an idempotency key alongside a unique constraint ensures retries safely return the original outcome.',
  },
  {
    id: 'dsa-complexity',
    skill: 'System Design',
    difficulty: 'ENTRY',
    category: 'CODING_LOGIC',
    prompt: 'Which data structure gives O(1) average lookup AND O(1) eviction of the least-recently-used item for an LRU cache?',
    options: [
      'Singly linked list alone',
      'Hash Map combined with a Doubly Linked List',
      'Binary Search Tree only',
      'Min-Heap without index references',
    ],
    correctIndex: 1,
    explanation: 'A Hash Map provides O(1) node lookup while a Doubly Linked List allows O(1) move-to-front and tail eviction.',
  },
  {
    id: 'security-jwt-cookie',
    skill: 'Security & Auth',
    difficulty: 'MID',
    category: 'CORE_CONCEPT',
    prompt: 'Why are `HttpOnly`, `SameSite=Lax`, and short expiration recommended when issuing authentication session cookies?',
    options: [
      'They make cookies readable by `document.cookie` analytics scripts',
      'They prevent client-side JavaScript (XSS) from exfiltrating tokens and mitigate cross-site request forgery (CSRF)',
      'They compress JSON payloads automatically',
      'They allow tokens to bypass TLS encryption',
    ],
    correctIndex: 1,
    explanation: '`HttpOnly` blocks JS access to the token, and `SameSite` restricts cross-origin state-changing cookie transmission.',
  },
];

function parseSkillList(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return String(raw)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

export class AssessmentService {
  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  /**
   * Select up to `count` questions calibrated to the job's required skills & level
   */
  buildQuestionsForJob(
    job: { title: string; skills?: string | null; level?: string | null },
    count: number = 6
  ): AssessmentQuestion[] {
    const jobSkills = parseSkillList(job.skills).map((s) => s.toLowerCase());
    const titleLower = (job.title || '').toLowerCase();

    const scored = QUESTION_BANK.map((q) => {
      let relevance = 0;
      const qSkill = q.skill.toLowerCase();
      if (jobSkills.some((js) => js.includes(qSkill) || qSkill.includes(js))) {
        relevance += 10;
      }
      if (titleLower.includes(qSkill)) {
        relevance += 5;
      }
      if (job.level && q.difficulty === job.level) {
        relevance += 2;
      }
      return { q, relevance };
    });

    scored.sort((a, b) => b.relevance - a.relevance);
    return scored.slice(0, Math.max(3, Math.min(count, QUESTION_BANK.length))).map((item) => item.q);
  }

  async assignAssessment(input: {
    candidateId: string;
    jobId: string;
    applicationId?: string;
    title?: string;
    durationMinutes?: number;
    questionCount?: number;
    expiresInDays?: number;
    invitedBy?: string;
  }) {
    const [candidate, job] = await Promise.all([
      prisma.candidate.findUnique({
        where: { id: input.candidateId },
        include: { linkedUser: { select: { id: true } } },
      }),
      prisma.job.findUnique({ where: { id: input.jobId } }),
    ]);

    if (!candidate) throw new Error('Candidate not found.');
    if (!job) throw new Error('Job not found.');

    const questions = this.buildQuestionsForJob(job, input.questionCount || 6);
    const rawToken = `ASSESS-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
    const tokenHash = this.hashToken(rawToken);
    const expiresInDays = input.expiresInDays ?? 7;
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
    const durationMinutes = input.durationMinutes ?? 25;
    const title = input.title?.trim() || `${job.title} — Technical Skill Assessment`;

    const assessment = await prisma.skillAssessment.create({
      data: {
        candidateId: candidate.id,
        jobId: job.id,
        applicationId: input.applicationId || null,
        tokenHash,
        title,
        difficulty: job.level || 'MID',
        durationMinutes,
        questionsJson: JSON.stringify(questions),
        totalQuestions: questions.length,
        status: 'PENDING',
        invitedBy: input.invitedBy || 'Recruitment Team',
        expiresAt,
      },
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        job: { select: { id: true, title: true, department: true } },
      },
    });

    const appBaseUrl = (config.APP_URL || config.FRONTEND_URL || 'http://localhost:3000').replace(
      /\/$/,
      ''
    );
    const assessmentUrl = `${appBaseUrl}/assessment/${rawToken}`;

    const subject = `Skill Assessment Invitation: ${job.title}`;
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #e2e8f0; padding: 32px; border-radius: 14px; border: 1px solid #334155;">
        <div style="font-size: 12px; font-weight: 700; color: #818cf8; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 8px;">Pre-Interview Technical Assessment</div>
        <h1 style="margin: 0 0 12px 0; font-size: 20px; color: #f8fafc;">Hello ${candidate.firstName},</h1>
        <p style="margin: 0 0 16px 0; font-size: 14px; color: #cbd5e1; line-height: 1.6;">
          You have been invited to complete the <strong>${title}</strong> for the <strong>${job.title}</strong> (${job.department}) position.
        </p>
        <div style="background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 16px; margin: 18px 0; font-size: 13px;">
          <div><strong>Questions:</strong> ${questions.length} skill-calibrated challenges</div>
          <div style="margin-top: 4px;"><strong>Time Limit:</strong> ${durationMinutes} minutes</div>
          <div style="margin-top: 4px;"><strong>Expires:</strong> ${expiresAt.toDateString()}</div>
        </div>
        <p style="margin: 22px 0;">
          <a href="${assessmentUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 8px;">Start Skill Assessment &rarr;</a>
        </p>
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">Direct Link: ${assessmentUrl}</p>
      </div>
    `;

    const emailResult = await emailService
      .sendEmail({
        to: candidate.email,
        subject,
        html,
        text: `Hello ${candidate.firstName}, complete your ${title} (${questions.length} questions, ${durationMinutes} mins) before ${expiresAt.toDateString()} at: ${assessmentUrl}`,
        templateType: 'CUSTOM',
        candidateId: candidate.id,
        applicationId: input.applicationId,
        jobId: job.id,
      })
      .catch(() => ({ success: false, status: 'FAILED' as const, error: 'Email delivery error' }));

    if (candidate.linkedUser?.id) {
      await notificationService
        .createNotification({
          userId: candidate.linkedUser.id,
          title: `Skill Assessment Assigned: ${job.title}`,
          message: `Complete your ${durationMinutes}-minute assessment (${questions.length} questions) using your invitation link.`,
          type: 'ACTION',
          link: `/assessment/${rawToken}`,
        })
        .catch(() => {});
    }

    await auditService.log({
      userEmail: input.invitedBy || null,
      event: 'SKILL_ASSESSMENT_ASSIGNED',
      endpoint: '/api/assessments/assign',
      method: 'POST',
      statusCode: 201,
      reason: `Assigned assessment "${title}" to ${candidate.email}`,
    });

    return {
      assessment: this.sanitizeAssessmentForStaff(assessment),
      assessmentUrl,
      token: rawToken,
      emailDelivery: {
        sent: emailResult.success && emailResult.status !== 'FAILED',
        status: emailResult.status,
      },
    };
  }

  private sanitizeAssessmentForStaff(a: any) {
    const { tokenHash: _th, questionsJson: _qj, ...rest } = a;
    return rest;
  }

  async listAssessmentsForStaff(filters?: {
    jobId?: string;
    candidateId?: string;
    status?: string;
  }) {
    const where: any = {};
    if (filters?.jobId && filters.jobId !== 'ALL') where.jobId = filters.jobId;
    if (filters?.candidateId) where.candidateId = filters.candidateId;
    if (filters?.status && filters.status !== 'ALL') where.status = filters.status;

    const list = await prisma.skillAssessment.findMany({
      where,
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        job: { select: { id: true, title: true, department: true, level: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return list.map((item) => this.sanitizeAssessmentForStaff(item));
  }

  async listAssessmentsForCandidate(candidateId?: string | null) {
    if (!candidateId) return [];
    const list = await prisma.skillAssessment.findMany({
      where: { candidateId },
      include: {
        job: { select: { id: true, title: true, department: true, level: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return list.map((item) => this.sanitizeAssessmentForStaff(item));
  }

  /**
   * Load tokenized assessment portal session (strips answer keys while active)
   */
  async getPortalSession(rawToken: string) {
    const tokenHash = this.hashToken(rawToken.trim());
    const assessment = await prisma.skillAssessment.findUnique({
      where: { tokenHash },
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        job: { select: { id: true, title: true, department: true, company: true, level: true } },
      },
    });

    if (!assessment) {
      throw new Error('Assessment link is invalid or not found.');
    }

    if (assessment.status !== 'COMPLETED' && assessment.expiresAt <= new Date()) {
      await prisma.skillAssessment.update({
        where: { id: assessment.id },
        data: { status: 'EXPIRED' },
      });
      throw new Error('This assessment invitation has expired.');
    }

    let current = assessment;
    if (assessment.status === 'PENDING') {
      current = await prisma.skillAssessment.update({
        where: { id: assessment.id },
        data: {
          status: 'IN_PROGRESS',
          startedAt: new Date(),
        },
        include: {
          candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
          job: { select: { id: true, title: true, department: true, company: true, level: true } },
        },
      });
    }

    const parsedQuestions: AssessmentQuestion[] = JSON.parse(current.questionsJson || '[]');
    const isCompleted = current.status === 'COMPLETED';
    const parsedAnswers: Record<string, number> = current.answersJson
      ? JSON.parse(current.answersJson)
      : {};

    return {
      id: current.id,
      title: current.title,
      difficulty: current.difficulty,
      durationMinutes: current.durationMinutes,
      totalQuestions: current.totalQuestions,
      status: current.status,
      expiresAt: current.expiresAt,
      startedAt: current.startedAt,
      completedAt: current.completedAt,
      scorePercentage: isCompleted ? current.scorePercentage : undefined,
      correctCount: isCompleted ? current.correctCount : undefined,
      candidate: current.candidate,
      job: current.job,
      questions: parsedQuestions.map((q) => ({
        id: q.id,
        skill: q.skill,
        difficulty: q.difficulty,
        category: q.category,
        prompt: q.prompt,
        codeSnippet: q.codeSnippet,
        options: q.options,
        ...(isCompleted
          ? {
              correctIndex: q.correctIndex,
              selectedIndex: parsedAnswers[q.id],
              explanation: q.explanation,
            }
          : {}),
      })),
    };
  }

  /**
   * Grade and submit tokenized skill assessment
   */
  async submitPortalAssessment(rawToken: string, answers: Record<string, number>) {
    const tokenHash = this.hashToken(rawToken.trim());
    const assessment = await prisma.skillAssessment.findUnique({
      where: { tokenHash },
      include: {
        candidate: { select: { id: true, firstName: true, lastName: true, email: true } },
        job: { select: { id: true, title: true, department: true } },
      },
    });

    if (!assessment) {
      throw new Error('Assessment link is invalid or not found.');
    }
    if (assessment.status === 'COMPLETED') {
      throw new Error('This assessment has already been submitted.');
    }
    if (assessment.expiresAt <= new Date()) {
      await prisma.skillAssessment.update({
        where: { id: assessment.id },
        data: { status: 'EXPIRED' },
      });
      throw new Error('This assessment invitation has expired.');
    }

    const questions: AssessmentQuestion[] = JSON.parse(assessment.questionsJson || '[]');
    let correctCount = 0;

    const breakdown = questions.map((q) => {
      const selected = typeof answers?.[q.id] === 'number' ? answers[q.id] : -1;
      const isCorrect = selected === q.correctIndex;
      if (isCorrect) correctCount += 1;
      return {
        id: q.id,
        skill: q.skill,
        prompt: q.prompt,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const totalQuestions = questions.length || 1;
    const scorePercentage = Math.round((correctCount / totalQuestions) * 100);
    const completedAt = new Date();

    await prisma.skillAssessment.update({
      where: { id: assessment.id },
      data: {
        answersJson: JSON.stringify(answers || {}),
        scorePercentage,
        correctCount,
        totalQuestions,
        status: 'COMPLETED',
        completedAt,
      },
    });

    await notificationService
      .notifyRoles(['HR', 'RECRUITER', 'ADMIN'], {
        title: `Assessment Completed: ${assessment.candidate.firstName} ${assessment.candidate.lastName}`,
        message: `Scored ${scorePercentage}% (${correctCount}/${totalQuestions}) on "${assessment.title}".`,
        type: scorePercentage >= 70 ? 'SUCCESS' : 'INFO',
        link: '/assessments',
      })
      .catch(() => {});

    await auditService.log({
      userEmail: assessment.candidate.email,
      role: 'CANDIDATE',
      event: 'SKILL_ASSESSMENT_COMPLETED',
      endpoint: `/api/assessments/portal/${rawToken.slice(0, 10)}.../submit`,
      method: 'POST',
      statusCode: 200,
      reason: `Completed ${assessment.title} with score ${scorePercentage}%`,
    });

    return {
      id: assessment.id,
      title: assessment.title,
      scorePercentage,
      correctCount,
      totalQuestions,
      completedAt,
      breakdown,
    };
  }
}

export default new AssessmentService();
