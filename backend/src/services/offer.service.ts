import { PrismaClient } from '@prisma/client';
import emailService from '@services/email.service';
import { OnboardingService } from '@services/onboarding.service';

const prisma = new PrismaClient();

export type CompensationTierType = 'CONSERVATIVE' | 'COMPETITIVE' | 'AGGRESSIVE' | 'CUSTOM';
export type WorkModelType = 'REMOTE' | 'HYBRID' | 'ON_SITE';
export type RiskClassification = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export interface PillarScore {
  name: string;
  key: 'baseSalary' | 'signOn' | 'equity' | 'workModel' | 'sentimentFit';
  weight: number;
  score: number;
  weightedScore: number;
  status: 'OPTIMAL' | 'COMPETITIVE' | 'VULNERABLE' | 'DEFICIENT';
  details: string;
}

export interface PillarBreakdown {
  baseSalary: PillarScore;
  signOn: PillarScore;
  equity: PillarScore;
  workModel: PillarScore;
  sentimentFit: PillarScore;
}

export interface OptimizationLever {
  id: string;
  pillar: 'baseSalary' | 'signOn' | 'equity' | 'workModel';
  title: string;
  description: string;
  actionType: 'INCREASE_BASE' | 'ADD_SIGN_ON' | 'INCREASE_EQUITY' | 'ENABLE_REMOTE' | 'ENABLE_HYBRID';
  currentValue: string | number;
  recommendedValue: string | number;
  expectedAcceptanceLift: number;
  financialImpact?: string;
  suggestedPatch: {
    baseSalary?: number;
    signingBonus?: number;
    bonusPercentage?: number;
    equityValue?: number;
    workModel?: WorkModelType;
  };
}

export interface CounterOfferRiskFactor {
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  factor: string;
  vulnerabilityRationale: string;
  mitigationStrategy: string;
}

export interface AcceptanceRiskReport {
  overallProbability: number;
  riskLevel: RiskClassification;
  confidenceScore: number;
  summaryRationale: string;
  pillars: PillarBreakdown;
  counterOfferVulnerabilities: CounterOfferRiskFactor[];
  strengths: string[];
  optimizationLevers: OptimizationLever[];
  benchmarkContext: {
    marketMidpoint: number;
    offeredBase: number;
    marketPercentile: number;
    totalCompYear1: number;
    currency: string;
  };
}

export interface AcceptanceRiskInput {
  candidateId: string;
  jobId?: string;
  applicationId?: string;
  tier?: CompensationTierType;
  customCompensation?: {
    baseSalary?: number;
    signingBonus?: number;
    bonusPercentage?: number;
    equityValue?: number;
    equitySharesOrUnits?: string;
    equityVestingSchedule?: string;
  };
  workModel?: WorkModelType;
  expirationDate?: string;
}

export interface CompensationTierDetails {
  tier: 'CONSERVATIVE' | 'COMPETITIVE' | 'AGGRESSIVE';
  label: string;
  description: string;
  baseSalary: number;
  currency: string;
  bonusPercentage: number;
  targetBonusAmount: number;
  signingBonus: number;
  equityValue: number;
  equitySharesOrUnits: string;
  equityVestingSchedule: string;
  totalFirstYearTargetCash: number;
  totalFourYearPackageValue: number;
  benefits: {
    healthCoverage: string;
    retirementMatch: string;
    ptoDays: number;
    remoteStipend: number;
    learningBudget: number;
  };
}

export interface CompensationBenchmarkResponse {
  candidate: {
    id: string;
    name: string;
    email: string;
    experience: number;
    skills: string[];
    score?: number;
    currentStatus: string;
  };
  job: {
    id: string;
    title: string;
    department: string;
    level: string;
    salary_min?: number | null;
    salary_max?: number | null;
    currency: string;
    location?: string | null;
  };
  applicationId?: string;
  marketContext: {
    experienceDeltaYears: number;
    scoreMultiplier: number;
    marketPercentileEstimate: string;
    hiringRecommendation: string;
    rationale: string;
  };
  tiers: {
    conservative: CompensationTierDetails;
    competitive: CompensationTierDetails;
    aggressive: CompensationTierDetails;
  };
}

export interface GenerateOfferInput {
  candidateId: string;
  jobId?: string;
  applicationId?: string;
  tier?: CompensationTierType;
  customCompensation?: {
    baseSalary?: number;
    signingBonus?: number;
    bonusPercentage?: number;
    equityValue?: number;
    equitySharesOrUnits?: string;
    equityVestingSchedule?: string;
  };
  startDate?: string;
  expirationDate?: string;
  reportingManager?: string;
  managerTitle?: string;
  workModel?: WorkModelType;
  officeLocation?: string;
  additionalClauses?: string[];
}

export interface OfferPackage {
  candidate: {
    id: string;
    name: string;
    email: string;
    location?: string;
  };
  job: {
    id: string;
    title: string;
    department: string;
    level: string;
    location?: string;
  };
  applicationId?: string;
  selectedTier: CompensationTierType;
  startDate: string;
  expirationDate: string;
  reportingManager: string;
  managerTitle: string;
  employmentType: string;
  workModel: WorkModelType;
  officeLocation: string;
  compensation: {
    baseSalary: number;
    currency: string;
    bonusPercentage: number;
    targetBonusAmount: number;
    signingBonus: number;
    equityValue: number;
    equitySharesOrUnits: string;
    equityVestingSchedule: string;
    totalFirstYearTargetCash: number;
    totalFourYearPackageValue: number;
    benefits: {
      healthCoverage: string;
      retirementMatch: string;
      ptoDays: number;
      remoteStipend: number;
      learningBudget: number;
    };
  };
  letterMarkdown: string;
  createdAt: string;
}

export interface ExtendOfferInput {
  applicationId?: string;
  candidateId?: string;
  jobId?: string;
  offerDetails: OfferPackage;
  notes?: string;
  sendEmail?: boolean;
  recruiterName?: string;
}

export interface ExtendOfferResponse {
  success: boolean;
  application: any;
  offerDetails: OfferPackage;
  portalToken: string;
  portalUrl: string;
  message: string;
}

// Generate a secure token for offer portal access
function generateOfferToken(applicationId: string, candidateId: string): string {
  const crypto = require('crypto');
  const data = `${applicationId}:${candidateId}:${Date.now()}`;
  return crypto.createHash('sha256').update(data).digest('hex');
}

// Decode offer token (basic validation)
function decodeOfferToken(token: string): { valid: boolean } {
  // Token is a SHA256 hash - just validate format
  const isValid = !!(token && token.length === 64 && /^[a-f0-9]{64}$/.test(token));
  return {
    valid: isValid,
  };
}

export interface OfferPortalResponse {
  applicationId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  jobLevel: string;
  jobDepartment: string;
  offerPackage: OfferPackage;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  expirationDate: string;
  createdAt: string;
}

export interface OfferResponseInput {
  action: 'ACCEPT' | 'DECLINE';
  candidateName?: string;
  signatureDataUrl?: string;
  feedback?: string;
}

export class OfferService {
  private prisma: any;
  private emailService: any;

  constructor(prismaClient?: any, emailSvc?: any) {
    this.prisma = prismaClient || prisma;
    this.emailService = emailSvc || emailService;
  }

  /**
   * Benchmark Compensation for a given candidate and target job
   */
  async calculateCompensationBenchmark(input: {
    candidateId: string;
    jobId?: string;
    applicationId?: string;
  }): Promise<CompensationBenchmarkResponse> {
    let { candidateId, jobId, applicationId } = input;

    // Resolve via application if provided
    let application: any = null;
    if (applicationId) {
      application = await this.prisma.application.findUnique({
        where: { id: applicationId },
        include: { candidate: true, job: true },
      });
      if (application) {
        candidateId = application.candidateId;
        jobId = application.jobId;
      }
    }

    const candidate = await this.prisma.candidate.findUnique({
      where: { id: candidateId },
      include: {
        screenings: true,
        interviews: {
          orderBy: { scheduledDate: 'desc' },
        },
      },
    });

    if (!candidate) {
      throw new Error(`Candidate with ID ${candidateId} not found`);
    }

    if (!jobId) {
      // Find candidate's latest application job if not specified
      const latestApp = await this.prisma.application.findFirst({
        where: { candidateId: candidate.id },
        orderBy: { appliedAt: 'desc' },
        include: { job: true },
      });
      if (latestApp) {
        jobId = latestApp.jobId;
        applicationId = latestApp.id;
      } else {
        const firstJob = await this.prisma.job.findFirst({
          where: { status: 'OPEN' },
          orderBy: { createdAt: 'desc' },
        });
        if (!firstJob) {
          throw new Error('No target job requisition available for compensation benchmarking');
        }
        jobId = firstJob.id;
      }
    } else if (!applicationId && candidate.id && jobId) {
      const matchedApp = await this.prisma.application.findFirst({
        where: { candidateId: candidate.id, jobId },
        orderBy: { appliedAt: 'desc' },
      });
      if (matchedApp) {
        application = matchedApp;
        applicationId = matchedApp.id;
      }
    }

    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new Error(`Job with ID ${jobId} not found`);
    }

    // Determine baseline salary ranges
    const currency = job.currency || 'USD';
    const level = (job.level || 'MID').toUpperCase();
    const candidateExperience = candidate.experience || 3;
    const candidateScore = candidate.score || 75;

    // Standard benchmark bands based on seniority if not explicitly configured in requisition
    const defaultBands: Record<string, { min: number; max: number; baseBonus: number; equityRange: [number, number]; targetYrs: number }> = {
      JUNIOR: { min: 75000, max: 95000, baseBonus: 8, equityRange: [15000, 30000], targetYrs: 2 },
      MID: { min: 105000, max: 145000, baseBonus: 12, equityRange: [35000, 75000], targetYrs: 4 },
      SENIOR: { min: 150000, max: 195000, baseBonus: 15, equityRange: [80000, 150000], targetYrs: 6 },
      LEAD: { min: 185000, max: 245000, baseBonus: 20, equityRange: [140000, 240000], targetYrs: 8 },
      EXECUTIVE: { min: 240000, max: 360000, baseBonus: 25, equityRange: [250000, 500000], targetYrs: 10 },
    };

    const bandDefaults = defaultBands[level] || defaultBands.MID;
    const salaryMin = job.salary_min && job.salary_min > 0 ? job.salary_min : bandDefaults.min;
    const salaryMax = job.salary_max && job.salary_max > salaryMin ? job.salary_max : bandDefaults.max;
    const salaryMidpoint = (salaryMin + salaryMax) / 2;

    // Calculate experience delta & candidate multiplier
    const experienceDelta = candidateExperience - bandDefaults.targetYrs;

    // Check if candidate has interview feedback score
    const interviewWithScore = candidate.interviews.find((i: any) => i.feedbackScore !== null && i.feedbackScore !== undefined);
    const feedbackFactor = interviewWithScore && interviewWithScore.feedbackScore ? (interviewWithScore.feedbackScore - 5) * 0.03 : 0;

    // Multiplier clamped between 0.92 and 1.25
    const rawScoreDelta = (candidateScore - 70) * 0.003;
    const rawExpDelta = experienceDelta * 0.015;
    const scoreMultiplier = Math.min(1.25, Math.max(0.92, 1.0 + rawScoreDelta + rawExpDelta + feedbackFactor));

    // Calculate Tiers
    // 1. Conservative (25th-40th Percentile)
    const consBase = Math.round((salaryMin + (salaryMidpoint - salaryMin) * 0.4) / 1000) * 1000;
    const consBonusPct = Math.max(5, bandDefaults.baseBonus - 3);
    const consBonusAmt = Math.round((consBase * (consBonusPct / 100)) / 500) * 500;
    const consSignOn = 0;
    const consEquity = Math.round(bandDefaults.equityRange[0] / 5000) * 5000;

    const conservativeTier: CompensationTierDetails = {
      tier: 'CONSERVATIVE',
      label: 'Conservative / Baseline Offer',
      description: 'Prudent compensation package aligned with the entry-to-median band, suitable for baseline fit with growth headroom.',
      baseSalary: consBase,
      currency,
      bonusPercentage: consBonusPct,
      targetBonusAmount: consBonusAmt,
      signingBonus: consSignOn,
      equityValue: consEquity,
      equitySharesOrUnits: `${Math.round(consEquity / 25).toLocaleString()} Options / RSUs`,
      equityVestingSchedule: '4-Year Standard Vesting (25% 1-year cliff, monthly thereafter)',
      totalFirstYearTargetCash: consBase + consBonusAmt + consSignOn,
      totalFourYearPackageValue: (consBase + consBonusAmt) * 4 + consSignOn + consEquity,
      benefits: {
        healthCoverage: '100% Employee Medical, Dental & Vision (80% Dependents)',
        retirementMatch: '401(k) Match up to 4% of Base Salary',
        ptoDays: 20,
        remoteStipend: 1000,
        learningBudget: 1500,
      },
    };

    // 2. Competitive / Target (50th-75th Percentile) - Calibrated by score multiplier
    const compBase = Math.round((salaryMidpoint * scoreMultiplier) / 1000) * 1000;
    const compBonusPct = bandDefaults.baseBonus;
    const compBonusAmt = Math.round((compBase * (compBonusPct / 100)) / 500) * 500;
    const compSignOn = Math.round((compBase * 0.05) / 1000) * 1000; // ~5% sign-on bonus
    const compEquity = Math.round(((bandDefaults.equityRange[0] + bandDefaults.equityRange[1]) / 2 * scoreMultiplier) / 5000) * 5000;

    const competitiveTier: CompensationTierDetails = {
      tier: 'COMPETITIVE',
      label: 'Competitive / Recommended Target',
      description: 'Market-calibrated package factoring in verified technical skills, screening score, and experience alignment.',
      baseSalary: compBase,
      currency,
      bonusPercentage: compBonusPct,
      targetBonusAmount: compBonusAmt,
      signingBonus: compSignOn,
      equityValue: compEquity,
      equitySharesOrUnits: `${Math.round(compEquity / 25).toLocaleString()} Options / RSUs`,
      equityVestingSchedule: '4-Year Standard Vesting (25% 1-year cliff, monthly thereafter)',
      totalFirstYearTargetCash: compBase + compBonusAmt + compSignOn,
      totalFourYearPackageValue: (compBase + compBonusAmt) * 4 + compSignOn + compEquity,
      benefits: {
        healthCoverage: 'Premium Medical, Dental & Vision (PPO/HSA options, 90% Dependents)',
        retirementMatch: '401(k) Match up to 5% with immediate vesting',
        ptoDays: 25,
        remoteStipend: 1500,
        learningBudget: 2500,
      },
    };

    // 3. Aggressive / Top-Tier (80th-95th Percentile)
    const aggBase = Math.round((Math.max(salaryMax * 0.96, salaryMidpoint * 1.15) * Math.max(1.0, scoreMultiplier)) / 1000) * 1000;
    const aggBonusPct = bandDefaults.baseBonus + 5;
    const aggBonusAmt = Math.round((aggBase * (aggBonusPct / 100)) / 500) * 500;
    const aggSignOn = Math.round((aggBase * 0.1) / 1000) * 1000; // 10% sign-on bonus
    const aggEquity = Math.round((bandDefaults.equityRange[1] * Math.max(1.05, scoreMultiplier)) / 5000) * 5000;

    const aggressiveTier: CompensationTierDetails = {
      tier: 'AGGRESSIVE',
      label: 'Aggressive / Top-Talent Closing Package',
      description: 'High-attraction total rewards structure designed to secure competitive counter-offers and top percentile talent.',
      baseSalary: aggBase,
      currency,
      bonusPercentage: aggBonusPct,
      targetBonusAmount: aggBonusAmt,
      signingBonus: aggSignOn,
      equityValue: aggEquity,
      equitySharesOrUnits: `${Math.round(aggEquity / 25).toLocaleString()} Options / RSUs`,
      equityVestingSchedule: '4-Year Standard Vesting with Double-Trigger Acceleration Protection',
      totalFirstYearTargetCash: aggBase + aggBonusAmt + aggSignOn,
      totalFourYearPackageValue: (aggBase + aggBonusAmt) * 4 + aggSignOn + aggEquity,
      benefits: {
        healthCoverage: 'Executive Comprehensive Health & Wellness Suite (100% Family Coverage)',
        retirementMatch: '401(k) Match up to 6% with immediate vesting + Profit Share Eligibility',
        ptoDays: 30,
        remoteStipend: 2500,
        learningBudget: 4000,
      },
    };

    const candidateSkills = candidate.skills ? (typeof candidate.skills === 'string' ? JSON.parse(candidate.skills) : candidate.skills) : [];

    let hiringRecommendation = 'EXTEND_COMPETITIVE_OFFER';
    let rationale = `Candidate score (${candidateScore}/100) and ${candidateExperience} years experience position them well for the ${level} ${job.title} role.`;
    if (candidateScore >= 85 || experienceDelta >= 2) {
      hiringRecommendation = 'HIGH_PRIORITY_EXTEND_TARGET_OR_AGGRESSIVE';
      rationale = `High-scoring candidate (${candidateScore}/100) with strong experience delta (+${experienceDelta}y vs role baseline). Recommend extending the Competitive or Aggressive package to maximize acceptance.`;
    } else if (candidateScore < 70) {
      hiringRecommendation = 'EXTEND_CONSERVATIVE_OFFER';
      rationale = `Candidate meets baseline qualifications but has potential skill ramp-up needed. Recommend Conservative tier with scheduled 6-month performance review.`;
    }

    return {
      candidate: {
        id: candidate.id,
        name: `${candidate.firstName} ${candidate.lastName}`,
        email: candidate.email,
        experience: candidateExperience,
        skills: candidateSkills,
        score: candidate.score || undefined,
        currentStatus: candidate.status,
      },
      job: {
        id: job.id,
        title: job.title,
        department: job.department,
        level: job.level,
        salary_min: job.salary_min,
        salary_max: job.salary_max,
        currency,
        location: job.location,
      },
      applicationId: applicationId || application?.id,
      marketContext: {
        experienceDeltaYears: experienceDelta,
        scoreMultiplier: Number(scoreMultiplier.toFixed(2)),
        marketPercentileEstimate: scoreMultiplier > 1.1 ? '75th–90th Percentile' : scoreMultiplier > 1.0 ? '55th–75th Percentile' : '35th–50th Percentile',
        hiringRecommendation,
        rationale,
      },
      tiers: {
        conservative: conservativeTier,
        competitive: competitiveTier,
        aggressive: aggressiveTier,
      },
    };
  }

  private async ensureCandidateEvaluated(candidateId: string, candidateObj?: any) {
    if (typeof (this.prisma as any)?.interview?.findFirst === 'function') {
      const evaluated = await (this.prisma as any).interview.findFirst({
        where: {
          candidateId,
          feedbackScore: { not: null },
        },
        orderBy: { updatedAt: 'desc' },
        select: { id: true, feedbackScore: true },
      });
      if (!evaluated) {
        throw new Error(
          'Candidate has not been evaluated by an Interviewer yet. Only evaluated candidates with an interview score can receive an offer letter.'
        );
      }
      return;
    }

    const embeddedInterviews = Array.isArray(candidateObj?.interviews)
      ? candidateObj.interviews
      : null;
    if (embeddedInterviews) {
      const hasEval = embeddedInterviews.some(
        (i: any) => i?.feedbackScore != null || i?.rating != null || i?.status === 'COMPLETED'
      );
      if (!hasEval) {
        throw new Error(
          'Candidate has not been evaluated by an Interviewer yet. Only evaluated candidates with an interview score can receive an offer letter.'
        );
      }
    }
  }

  /**
   * Synthesize a formal Offer Letter & Package
   */
  async generateOfferLetter(input: GenerateOfferInput): Promise<OfferPackage> {
    const benchmark = await this.calculateCompensationBenchmark({
      candidateId: input.candidateId,
      jobId: input.jobId,
      applicationId: input.applicationId,
    });
    await this.ensureCandidateEvaluated(benchmark.candidate.id, benchmark.candidate);

    const tierKey = (input.tier || 'COMPETITIVE').toLowerCase() as 'conservative' | 'competitive' | 'aggressive' | 'custom';
    let selectedTierDetails: CompensationTierDetails;

    if (tierKey === 'custom' && input.customCompensation) {
      const baseSalary = input.customCompensation.baseSalary || benchmark.tiers.competitive.baseSalary;
      const bonusPercentage = input.customCompensation.bonusPercentage ?? benchmark.tiers.competitive.bonusPercentage;
      const targetBonusAmount = Math.round(baseSalary * (bonusPercentage / 100));
      const signingBonus = input.customCompensation.signingBonus ?? 0;
      const equityValue = input.customCompensation.equityValue ?? benchmark.tiers.competitive.equityValue;
      const equitySharesOrUnits = input.customCompensation.equitySharesOrUnits || `${Math.round(equityValue / 25).toLocaleString()} Options / RSUs`;
      const equityVestingSchedule = input.customCompensation.equityVestingSchedule || '4-Year Standard Vesting (25% 1-year cliff, monthly thereafter)';

      selectedTierDetails = {
        tier: 'COMPETITIVE',
        label: 'Custom Tailored Offer',
        description: 'Customized compensation package specified by the hiring team.',
        baseSalary,
        currency: benchmark.job.currency,
        bonusPercentage,
        targetBonusAmount,
        signingBonus,
        equityValue,
        equitySharesOrUnits,
        equityVestingSchedule,
        totalFirstYearTargetCash: baseSalary + targetBonusAmount + signingBonus,
        totalFourYearPackageValue: (baseSalary + targetBonusAmount) * 4 + signingBonus + equityValue,
        benefits: benchmark.tiers.competitive.benefits,
      };
    } else {
      selectedTierDetails = benchmark.tiers[tierKey as 'conservative' | 'competitive' | 'aggressive'] || benchmark.tiers.competitive;
    }

    // Default Dates
    const now = new Date();
    const defaultStart = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000); // 2 weeks out
    const defaultExpiry = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days from now

    const startDateStr = input.startDate || defaultStart.toISOString().split('T')[0];
    const expiryDateStr = input.expirationDate || defaultExpiry.toISOString().split('T')[0];
    const reportingManager = input.reportingManager || 'VP of Engineering / Hiring Manager';
    const managerTitle = input.managerTitle || 'Department Head';
    const workModel = input.workModel || 'REMOTE';
    const officeLocation = input.officeLocation || benchmark.job.location || 'San Francisco, CA / Hybrid Remote';

    // Format currency
    const formatCurr = (amount: number) => {
      return `${benchmark.job.currency} $${amount.toLocaleString()}`;
    };

    // Generate Formal Offer Letter in Executive Markdown
    const letterMarkdown = `
# Formal Offer of Employment

**Date:** ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}

**Candidate:** ${benchmark.candidate.name}
**Email:** ${benchmark.candidate.email}
**Position:** ${benchmark.job.level} ${benchmark.job.title}
**Department:** ${benchmark.job.department}
**Reporting Manager:** ${reportingManager} (${managerTitle})
**Work Arrangement:** ${workModel === 'REMOTE' ? 'Full-Time Remote' : workModel === 'HYBRID' ? 'Hybrid Flexible' : 'On-Site Office'}
**Location:** ${officeLocation}
**Target Start Date:** ${new Date(startDateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
**Offer Expiration Date:** ${new Date(expiryDateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}

---

### Dear ${benchmark.candidate.name},

On behalf of the leadership team and hiring committee, we are thrilled to extend this formal offer of employment for the position of **${benchmark.job.level} ${benchmark.job.title}** in our **${benchmark.job.department}** team.

Based on your exceptional background, demonstrated technical proficiency, and positive interview evaluations, we are confident that your leadership and expertise will make a substantial impact on our engineering initiatives and company trajectory.

---

### 1. Position & Scope of Role
- **Title:** ${benchmark.job.level} ${benchmark.job.title}
- **Department:** ${benchmark.job.department}
- **Employment Status:** Regular Full-Time, Exempt
- **Manager:** Reporting directly to ${reportingManager}, ${managerTitle}
- **Primary Duties:** Designing, developing, and deploying scalable software systems, mentoring team members, and collaborating cross-functionally to achieve product milestones.

---

### 2. Comprehensive Total Rewards & Compensation Package

| Compensation Component | Amount / Details |
| :--- | :--- |
| **Annual Base Salary** | **${formatCurr(selectedTierDetails.baseSalary)}** / year (paid semi-monthly) |
| **Annual Target Performance Bonus** | **${selectedTierDetails.bonusPercentage}%** (~${formatCurr(selectedTierDetails.targetBonusAmount)}) based on company & individual OKRs |
| **One-Time Signing Bonus** | **${selectedTierDetails.signingBonus > 0 ? formatCurr(selectedTierDetails.signingBonus) : 'N/A'}** (payable upon first payroll cycle) |
| **First-Year Target Cash** | **${formatCurr(selectedTierDetails.totalFirstYearTargetCash)}** |
| **Equity Incentive Grant** | **${selectedTierDetails.equitySharesOrUnits}** (Estimated Fair Market Value: **${formatCurr(selectedTierDetails.equityValue)}**) |
| **Equity Vesting Schedule** | ${selectedTierDetails.equityVestingSchedule} |
| **Estimated 4-Year Package Value** | **${formatCurr(selectedTierDetails.totalFourYearPackageValue)}** |

---

### 3. Comprehensive Health & Welfare Benefits
You will be eligible to participate in our full suite of employee benefits, effective on your first day of employment:
- **Comprehensive Healthcare:** ${selectedTierDetails.benefits.healthCoverage}.
- **Retirement Planning:** ${selectedTierDetails.benefits.retirementMatch}.
- **Paid Time Off (PTO):** ${selectedTierDetails.benefits.ptoDays} days of paid annual vacation plus 11 paid company holidays and floating personal wellness days.
- **Home Office & Remote Stipend:** ${formatCurr(selectedTierDetails.benefits.remoteStipend)} initial remote equipment setup allowance + monthly tech subsidy.
- **Continuous Learning & Growth:** ${formatCurr(selectedTierDetails.benefits.learningBudget)} annual budget for conferences, courses, and certifications.
- **Equipment:** High-performance developer workstation (latest Apple MacBook Pro or equivalent Linux workstation) and peripheral peripherals.

---

### 4. Contingencies & Terms of Employment
This offer is contingent upon:
1. Satisfactory completion of standard background and reference verifications.
2. Verification of your legal eligibility to work in the designated jurisdiction (Form I-9 completion within 3 days of start).
3. Execution of the standard Employee Proprietary Information and Inventions Agreement (PIIA).

*Employment with the company is on an "at-will" basis, meaning either you or the company may terminate the employment relationship at any time, with or without cause or advance notice.*

---

### 5. Acceptance & Execution
To accept this offer, please sign and date this letter below and return it to Human Resources on or before **${new Date(expiryDateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}**.

We are excited about the prospect of welcoming you to our team!

Warm regards,

**${reportingManager}**
${managerTitle}
AI Smart Recruitment Platform

---

### Candidate Acceptance Signature

I hereby accept the offer of employment as outlined above.

\n\n
_________________________________________ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; _______________________
**Candidate Signature: ${benchmark.candidate.name}** &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; **Date**
`.trim();

    return {
      candidate: {
        id: benchmark.candidate.id,
        name: benchmark.candidate.name,
        email: benchmark.candidate.email,
        location: benchmark.job.location || undefined,
      },
      job: {
        id: benchmark.job.id,
        title: benchmark.job.title,
        department: benchmark.job.department,
        level: benchmark.job.level,
        location: officeLocation,
      },
      applicationId: benchmark.applicationId,
      selectedTier: input.tier || 'COMPETITIVE',
      startDate: startDateStr,
      expirationDate: expiryDateStr,
      reportingManager,
      managerTitle,
      employmentType: 'Full-Time Regular (Exempt)',
      workModel,
      officeLocation,
      compensation: selectedTierDetails,
      letterMarkdown,
      createdAt: new Date().toISOString(),
    };
  }

  /**
   * Extend the offer: Move application and candidate status to OFFERED and log offer notes
   * Returns the offer details and a secure portal token for candidate acceptance
   */
  async extendOffer(input: ExtendOfferInput): Promise<ExtendOfferResponse> {
    const { offerDetails, notes } = input;
    let application: any = null;

    if (input.applicationId) {
      application = await this.prisma.application.findUnique({
        where: { id: input.applicationId },
        include: { candidate: true, job: true },
      });
    } else if (input.candidateId && input.jobId) {
      application = await this.prisma.application.findFirst({
        where: { candidateId: input.candidateId, jobId: input.jobId },
        include: { candidate: true, job: true },
      });

      if (!application) {
        const [cand, job] = await Promise.all([
          this.prisma.candidate.findUnique({ where: { id: input.candidateId } }),
          this.prisma.job.findUnique({ where: { id: input.jobId } }),
        ]);
        if (!cand) {
          throw new Error(`Candidate with ID ${input.candidateId} not found`);
        }
        if (!job) {
          throw new Error(`Job with ID ${input.jobId} not found`);
        }

        application = await this.prisma.application.create({
          data: {
            candidateId: input.candidateId,
            jobId: input.jobId,
            status: 'OFFERED',
            notes: 'Application initialized automatically when extending formal offer.',
          },
          include: { candidate: true, job: true },
        });
      }
    }

    if (!application) {
      throw new Error(
        input.applicationId
          ? `Application with ID ${input.applicationId} not found`
          : 'Application ID or candidate & job pair is required to extend an offer'
      );
    }

    await this.ensureCandidateEvaluated(application.candidateId, application.candidate);

    const applicationId = application.id;

    const offerSummaryNote = `[OFFER EXTENDED - ${new Date().toLocaleDateString()}] ` +
      `Base: ${offerDetails.compensation.currency} ${offerDetails.compensation.baseSalary.toLocaleString()}, ` +
      `Bonus: ${offerDetails.compensation.bonusPercentage}%, ` +
      `Sign-On: ${offerDetails.compensation.currency} ${offerDetails.compensation.signingBonus.toLocaleString()}, ` +
      `Equity: ${offerDetails.compensation.equitySharesOrUnits} (${offerDetails.compensation.currency} ${offerDetails.compensation.equityValue.toLocaleString()}), ` +
      `Target Start: ${offerDetails.startDate}, ` +
      `Expires: ${offerDetails.expirationDate}. ` +
      (notes ? `Notes: ${notes}` : '');

    const updatedNotes = application.notes
      ? `${application.notes}\n\n${offerSummaryNote}`
      : offerSummaryNote;

    // Synchronize candidate status to OFFERED
    await this.prisma.candidate.update({
      where: { id: application.candidateId },
      data: { status: 'OFFERED' },
    });

    // Update Application status to OFFERED
    const updatedApplication = await this.prisma.application.update({
      where: { id: applicationId },
      data: {
        status: 'OFFERED',
        notes: updatedNotes,
      },
      include: { candidate: true, job: true },
    });

    // Generate secure portal token for candidate acceptance
    const portalToken = this.generateOfferAccessToken(applicationId, application.candidateId, offerDetails);

    // Automatically trigger formal offer dispatch email if not explicitly skipped
    if (input.sendEmail !== false) {
      try {
        await this.emailService.sendOfferDispatch({
          candidate: {
            id: application.candidate.id,
            name: `${application.candidate.firstName} ${application.candidate.lastName}`,
            email: application.candidate.email,
          },
          job: {
            id: application.job.id,
            title: application.job.title,
            department: application.job.department,
            level: application.job.level,
          },
          applicationId: application.id,
          offerDetails: {
            compensation: offerDetails.compensation,
            startDate: offerDetails.startDate,
            expirationDate: offerDetails.expirationDate,
            reportingManager: offerDetails.reportingManager,
            letterMarkdown: offerDetails.letterMarkdown,
          },
          recruiterName: input.recruiterName,
          portalToken,
        });
      } catch (err) {
        console.warn('Failed to automatically dispatch offer email:', err);
      }
    }

    return {
      success: true,
      application: updatedApplication,
      offerDetails,
      portalToken,
      portalUrl: `${process.env.APP_URL || process.env.FRONTEND_URL || 'http://localhost:3000'}/offers/${portalToken}`,
      message: `Offer successfully extended to ${application.candidate.firstName} ${application.candidate.lastName} for ${application.job.title}`,
    };
  }

  /**
   * Retrieve offer details via secure token (public endpoint for candidates)
   */
  async getOfferByToken(token: string): Promise<OfferPortalResponse> {
    if (!decodeOfferToken(token).valid) {
      throw new Error('Invalid or expired offer token');
    }

    // In a production system, you'd look up the token in a database
    // For now, we'll store token mappings in-memory or in a dedicated table
    // This is a simplified implementation - in production, add OfferToken model to Prisma
    const tokenLookup = (global as any).offerTokens || {};
    const tokenData = tokenLookup[token];

    if (!tokenData) {
      throw new Error('Offer not found');
    }

    const { applicationId } = tokenData;
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { candidate: true, job: true },
    });

    if (!application) {
      throw new Error('Application not found');
    }

    // For this version, we'll return the stored offer package
    // In production, this would be retrieved from a dedicated table
    const offerPackage = tokenData.offerPackage as OfferPackage;

    return {
      applicationId: application.id,
      candidateId: application.candidate.id,
      candidateName: `${application.candidate.firstName} ${application.candidate.lastName}`,
      candidateEmail: application.candidate.email,
      jobTitle: application.job.title,
      jobLevel: application.job.level,
      jobDepartment: application.job.department,
      offerPackage,
      status: (application.status === 'HIRED' ? 'ACCEPTED' :
               application.status === 'REJECTED' ? 'DECLINED' : 'PENDING') as 'PENDING' | 'ACCEPTED' | 'DECLINED',
      expirationDate: offerPackage.expirationDate,
      createdAt: offerPackage.createdAt,
    };
  }

  /**
   * Process candidate response to offer (accept/decline with optional signature)
   */
  async processOfferResponse(token: string, input: OfferResponseInput) {
    if (!decodeOfferToken(token).valid) {
      throw new Error('Invalid or expired offer token');
    }

    const tokenLookup = (global as any).offerTokens || {};
    const tokenData = tokenLookup[token];

    if (!tokenData) {
      throw new Error('Offer not found');
    }

    const { applicationId } = tokenData;
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { candidate: true, job: true },
    });

    if (!application) {
      throw new Error('Application not found');
    }

    // Check if offer has expired
    const expirationDate = new Date(tokenData.offerPackage.expirationDate);
    if (new Date() > expirationDate) {
      throw new Error('Offer has expired');
    }

    if (input.action === 'ACCEPT') {
      // Update application and candidate to HIRED status
      await Promise.all([
        this.prisma.candidate.update({
          where: { id: application.candidateId },
          data: { status: 'HIRED' },
        }),
        this.prisma.application.update({
          where: { id: applicationId },
          data: {
            status: 'HIRED',
            notes: `${application.notes || ''}\n\n[OFFER ACCEPTED - ${new Date().toLocaleDateString()}] Candidate signed and accepted offer via digital portal.${
              input.feedback ? ` Candidate notes: ${input.feedback}` : ''
            }`,
          },
        }),
      ]);

      // Auto-provision onboarding plan if Prisma onboarding model is available
      try {
        if ((this.prisma as any).onboardingPlan) {
          const onboardingSvc = new OnboardingService(this.prisma);
          await onboardingSvc.createFromHiredApplication(applicationId);
        }
      } catch (onboardingErr) {
        console.warn('Non-fatal: failed to auto-provision onboarding plan:', onboardingErr);
      }

      // In production, store the signature and send acceptance confirmation email
      console.log(`Offer accepted by ${application.candidate.firstName} ${application.candidate.lastName}`);

      return {
        success: true,
        action: 'ACCEPT',
        message: 'Offer accepted successfully! Welcome to the team!',
        applicationId,
      };
    } else if (input.action === 'DECLINE') {
      // Update application to REJECTED status
      await Promise.all([
        this.prisma.candidate.update({
          where: { id: application.candidateId },
          data: { status: 'REJECTED' },
        }),
        this.prisma.application.update({
          where: { id: applicationId },
          data: {
            status: 'REJECTED',
            notes: `${application.notes || ''}\n\n[OFFER DECLINED - ${new Date().toLocaleDateString()}] Candidate declined offer via digital portal.${
              input.feedback ? ` Reason: ${input.feedback}` : ''
            }`,
          },
        }),
      ]);

      console.log(`Offer declined by ${application.candidate.firstName} ${application.candidate.lastName}`);

      return {
        success: true,
        action: 'DECLINE',
        message: 'We appreciate your consideration. Best of luck with your career!',
        applicationId,
      };
    }

    throw new Error('Invalid action');
  }

  /**
   * Generate and store an offer access token (returns secure token for candidate portal)
   */
  generateOfferAccessToken(applicationId: string, candidateId: string, offerPackage: OfferPackage): string {
    const token = generateOfferToken(applicationId, candidateId);

    // Store token mapping in memory (in production, use database)
    if (!(global as any).offerTokens) {
      (global as any).offerTokens = {};
    }

    (global as any).offerTokens[token] = {
      applicationId,
      candidateId,
      offerPackage,
      createdAt: new Date(),
      expiresAt: new Date(new Date().getTime() + 30 * 24 * 60 * 60 * 1000), // 30 days
    };

    return token;
  }

  /**
   * 5-Pillar Predictive Counter-Offer & Acceptance Risk Analysis Engine
   */
  async analyzeAcceptanceRisk(input: AcceptanceRiskInput): Promise<AcceptanceRiskReport> {
    const { candidateId, jobId, applicationId, tier, customCompensation, workModel } = input;

    // Fetch candidate and job benchmark data
    const benchmark = await this.calculateCompensationBenchmark({
      candidateId,
      jobId,
      applicationId,
    });

    const candidate = await this.prisma.candidate.findUnique({
      where: { id: candidateId },
      include: {
        screenings: true,
        interviews: true,
      },
    });

    if (!candidate) {
      throw new Error(`Candidate with ID ${candidateId} not found`);
    }

    const job = await this.prisma.job.findUnique({
      where: { id: benchmark.job.id },
    });

    if (!job) {
      throw new Error(`Job with ID ${benchmark.job.id} not found`);
    }

    // Determine target compensation package values based on selected tier or custom inputs
    const selectedTier = tier || 'COMPETITIVE';
    let baseSalary = benchmark.tiers.competitive.baseSalary;
    let signingBonus = benchmark.tiers.competitive.signingBonus;
    let bonusPercentage = benchmark.tiers.competitive.bonusPercentage;
    let equityValue = benchmark.tiers.competitive.equityValue;
    const selectedWorkModel: WorkModelType = workModel || 'HYBRID';

    if (selectedTier === 'CONSERVATIVE') {
      baseSalary = benchmark.tiers.conservative.baseSalary;
      signingBonus = benchmark.tiers.conservative.signingBonus;
      bonusPercentage = benchmark.tiers.conservative.bonusPercentage;
      equityValue = benchmark.tiers.conservative.equityValue;
    } else if (selectedTier === 'AGGRESSIVE') {
      baseSalary = benchmark.tiers.aggressive.baseSalary;
      signingBonus = benchmark.tiers.aggressive.signingBonus;
      bonusPercentage = benchmark.tiers.aggressive.bonusPercentage;
      equityValue = benchmark.tiers.aggressive.equityValue;
    } else if (selectedTier === 'CUSTOM' && customCompensation) {
      if (customCompensation.baseSalary !== undefined) baseSalary = customCompensation.baseSalary;
      if (customCompensation.signingBonus !== undefined) signingBonus = customCompensation.signingBonus;
      if (customCompensation.bonusPercentage !== undefined) bonusPercentage = customCompensation.bonusPercentage;
      if (customCompensation.equityValue !== undefined) equityValue = customCompensation.equityValue;
    }

    const currency = benchmark.job.currency || 'USD';
    const level = (benchmark.job.level || 'MID').toUpperCase();
    const candidateScore = candidate.score || 75;

    // Benchmarking standards
    const defaultBands: Record<string, { min: number; max: number; baseBonus: number; equityRange: [number, number]; targetYrs: number }> = {
      JUNIOR: { min: 75000, max: 95000, baseBonus: 8, equityRange: [15000, 30000], targetYrs: 2 },
      MID: { min: 105000, max: 145000, baseBonus: 12, equityRange: [35000, 75000], targetYrs: 4 },
      SENIOR: { min: 150000, max: 195000, baseBonus: 15, equityRange: [80000, 150000], targetYrs: 6 },
      LEAD: { min: 185000, max: 245000, baseBonus: 20, equityRange: [140000, 240000], targetYrs: 8 },
      EXECUTIVE: { min: 240000, max: 360000, baseBonus: 25, equityRange: [250000, 500000], targetYrs: 10 },
    };

    const bandDefaults = defaultBands[level] || defaultBands.MID;
    const salaryMin = job.salary_min && job.salary_min > 0 ? job.salary_min : bandDefaults.min;
    const salaryMax = job.salary_max && job.salary_max > salaryMin ? job.salary_max : bandDefaults.max;
    const salaryMidpoint = (salaryMin + salaryMax) / 2;
    const scoreMultiplier = benchmark.marketContext.scoreMultiplier || 1.0;
    const calibratedMidpoint = salaryMidpoint * scoreMultiplier;

    // --- PILLAR 1: Base Salary Market Competitiveness (Weight 0.40) ---
    const baseRatio = baseSalary / calibratedMidpoint;
    let baseScore = 70;
    if (baseRatio >= 1.15) {
      baseScore = 100;
    } else if (baseRatio >= 1.0) {
      baseScore = Math.round(85 + ((baseRatio - 1.0) / 0.15) * 15);
    } else if (baseRatio >= 0.9) {
      baseScore = Math.round(65 + ((baseRatio - 0.9) / 0.1) * 20);
    } else if (baseRatio >= 0.75) {
      baseScore = Math.round(40 + ((baseRatio - 0.75) / 0.15) * 25);
    } else {
      baseScore = Math.max(10, Math.round((baseRatio / 0.75) * 40));
    }

    const baseStatus: PillarScore['status'] =
      baseScore >= 85 ? 'OPTIMAL' : baseScore >= 70 ? 'COMPETITIVE' : baseScore >= 50 ? 'VULNERABLE' : 'DEFICIENT';
    const basePctDiff = Math.round(((baseSalary - salaryMidpoint) / salaryMidpoint) * 100);
    const baseDetails = `${basePctDiff >= 0 ? `+${basePctDiff}%` : `${basePctDiff}%`} vs market midpoint (${currency} ${salaryMidpoint.toLocaleString()})`;

    const pillarBase: PillarScore = {
      name: 'Base Salary Competitiveness',
      key: 'baseSalary',
      weight: 0.4,
      score: baseScore,
      weightedScore: Number((baseScore * 0.4).toFixed(1)),
      status: baseStatus,
      details: baseDetails,
    };

    // --- PILLAR 2: Sign-On Cash Incentive (Weight 0.15) ---
    const signOnRatio = baseSalary > 0 ? signingBonus / baseSalary : 0;
    let signOnScore = 45;
    if (signOnRatio >= 0.1) {
      signOnScore = Math.min(100, Math.round(90 + ((signOnRatio - 0.1) / 0.05) * 10));
    } else if (signOnRatio >= 0.05) {
      signOnScore = Math.round(75 + ((signOnRatio - 0.05) / 0.05) * 15);
    } else if (signOnRatio > 0) {
      signOnScore = Math.round(55 + (signOnRatio / 0.05) * 20);
    } else {
      signOnScore = 45;
    }

    const signOnStatus: PillarScore['status'] =
      signOnScore >= 85 ? 'OPTIMAL' : signOnScore >= 70 ? 'COMPETITIVE' : signOnScore >= 50 ? 'VULNERABLE' : 'DEFICIENT';
    const signOnPctOfBase = (signOnRatio * 100).toFixed(1);
    const signOnDetails =
      signingBonus > 0
        ? `${currency} ${signingBonus.toLocaleString()} upfront cash incentive (${signOnPctOfBase}% of base)`
        : 'No sign-on bonus currently allocated';

    const pillarSignOn: PillarScore = {
      name: 'Sign-On Cash Incentive',
      key: 'signOn',
      weight: 0.15,
      score: signOnScore,
      weightedScore: Number((signOnScore * 0.15).toFixed(1)),
      status: signOnStatus,
      details: signOnDetails,
    };

    // --- PILLAR 3: 4-Year Equity Valuation & Upside (Weight 0.15) ---
    const expectedEquityMidpoint = Math.max(
      10000,
      ((bandDefaults.equityRange[0] + bandDefaults.equityRange[1]) / 2) * scoreMultiplier
    );
    const equityRatio = equityValue / expectedEquityMidpoint;
    let equityScore = 65;
    if (equityRatio >= 1.2) {
      equityScore = 100;
    } else if (equityRatio >= 1.0) {
      equityScore = Math.round(85 + ((equityRatio - 1.0) / 0.2) * 15);
    } else if (equityRatio >= 0.7) {
      equityScore = Math.round(65 + ((equityRatio - 0.7) / 0.3) * 20);
    } else if (equityRatio >= 0.3) {
      equityScore = Math.round(40 + ((equityRatio - 0.3) / 0.4) * 25);
    } else {
      equityScore = Math.max(15, Math.round((equityRatio / 0.3) * 40));
    }

    const equityStatus: PillarScore['status'] =
      equityScore >= 85 ? 'OPTIMAL' : equityScore >= 70 ? 'COMPETITIVE' : equityScore >= 50 ? 'VULNERABLE' : 'DEFICIENT';
    const equityDetails =
      equityValue > 0
        ? `${currency} ${equityValue.toLocaleString()} 4-year grant value (${Math.round(equityRatio * 100)}% of target)`
        : 'No equity allocation included';

    const pillarEquity: PillarScore = {
      name: '4-Year Equity Upside',
      key: 'equity',
      weight: 0.15,
      score: equityScore,
      weightedScore: Number((equityScore * 0.15).toFixed(1)),
      status: equityStatus,
      details: equityDetails,
    };

    // --- PILLAR 4: Workplace Model & Flexibility Alignment (Weight 0.15) ---
    let workModelScore = 82;
    let workModelDetails = 'Hybrid flexibility (standard alignment)';
    const candLocation = (candidate.location || '').toLowerCase();
    const jobLocation = (job.location || '').toLowerCase();

    if (selectedWorkModel === 'REMOTE') {
      workModelScore = 96;
      workModelDetails = 'Full remote flexibility provides maximum candidate appeal and zero commute friction';
    } else if (selectedWorkModel === 'HYBRID') {
      workModelScore = 82;
      workModelDetails = 'Hybrid schedule (2-3 days office) matches prevailing market preference';
    } else {
      // ON_SITE
      const isLocal =
        candLocation &&
        jobLocation &&
        (candLocation.includes(jobLocation) ||
          jobLocation.includes(candLocation) ||
          candLocation.split(',')[0].trim() === jobLocation.split(',')[0].trim());
      if (isLocal) {
        workModelScore = 65;
        workModelDetails = 'On-site requirement in local market area (minor flexibility friction)';
      } else {
        workModelScore = 38;
        workModelDetails = 'On-site requirement with non-local candidate (relocation friction and high decline risk)';
      }
    }

    const workModelStatus: PillarScore['status'] =
      workModelScore >= 85 ? 'OPTIMAL' : workModelScore >= 70 ? 'COMPETITIVE' : workModelScore >= 50 ? 'VULNERABLE' : 'DEFICIENT';

    const pillarWorkModel: PillarScore = {
      name: 'Workplace Model & Flexibility',
      key: 'workModel',
      weight: 0.15,
      score: workModelScore,
      weightedScore: Number((workModelScore * 0.15).toFixed(1)),
      status: workModelStatus,
      details: workModelDetails,
    };

    // --- PILLAR 5: Candidate Sentiment Fit & Screening Match (Weight 0.15) ---
    const interviewWithScore = candidate.interviews.find(
      (i: any) => i.feedbackScore !== null && i.feedbackScore !== undefined
    );
    let sentimentScore = candidateScore;
    let sentimentDetails = `Screening match score: ${candidateScore}/100`;

    if (interviewWithScore && interviewWithScore.feedbackScore) {
      const normalizedInterviewScore = Math.min(100, Math.round(interviewWithScore.feedbackScore * 10));
      sentimentScore = Math.round(candidateScore * 0.5 + normalizedInterviewScore * 0.5);
      sentimentDetails = `Combined AI screening (${candidateScore}/100) & interview feedback (${interviewWithScore.feedbackScore}/10)`;
    }

    sentimentScore = Math.max(25, Math.min(98, sentimentScore));

    const sentimentStatus: PillarScore['status'] =
      sentimentScore >= 85 ? 'OPTIMAL' : sentimentScore >= 70 ? 'COMPETITIVE' : sentimentScore >= 50 ? 'VULNERABLE' : 'DEFICIENT';

    const pillarSentiment: PillarScore = {
      name: 'Candidate Sentiment & Fit',
      key: 'sentimentFit',
      weight: 0.15,
      score: sentimentScore,
      weightedScore: Number((sentimentScore * 0.15).toFixed(1)),
      status: sentimentStatus,
      details: sentimentDetails,
    };

    // Calculate Overall Acceptance Probability
    const overallProbability = Math.round(
      pillarBase.weightedScore +
        pillarSignOn.weightedScore +
        pillarEquity.weightedScore +
        pillarWorkModel.weightedScore +
        pillarSentiment.weightedScore
    );

    const clampedProbability = Math.max(5, Math.min(99, overallProbability));

    // Determine Risk Classification
    let riskLevel: RiskClassification = 'LOW';
    if (clampedProbability >= 80) {
      riskLevel = 'LOW';
    } else if (clampedProbability >= 65) {
      riskLevel = 'MODERATE';
    } else if (clampedProbability >= 50) {
      riskLevel = 'HIGH';
    } else {
      riskLevel = 'CRITICAL';
    }

    // Confidence score based on data availability
    let confidenceScore = 86;
    if (interviewWithScore) confidenceScore += 8;
    if (candidate.experience && candidate.skills) confidenceScore += 4;
    confidenceScore = Math.min(98, confidenceScore);

    // Summary Rationale
    let summaryRationale = `The offered package has an estimated ${clampedProbability}% acceptance probability (${riskLevel} counter-offer risk). `;
    if (riskLevel === 'LOW') {
      summaryRationale += `The offer structure provides strong market alignment across base salary, upside incentives, and workplace flexibility. High likelihood of rapid candidate sign-off.`;
    } else if (riskLevel === 'MODERATE') {
      summaryRationale += `The package is fundamentally solid but may face modest friction if the candidate holds competing offers or receives a retention counter-offer from their current employer.`;
    } else if (riskLevel === 'HIGH') {
      summaryRationale += `Vulnerabilities identified in one or more core compensation pillars (e.g. sub-median base or low upfront incentive) leave the candidate susceptible to counter-offers.`;
    } else {
      summaryRationale += `Severe risk of offer rejection or candidate acceptance of competing opportunities. Actionable package restructuring recommended prior to formal extension.`;
    }

    // Identify Counter-Offer Vulnerabilities
    const counterOfferVulnerabilities: CounterOfferRiskFactor[] = [];
    const strengths: string[] = [];

    if (baseScore < 70) {
      counterOfferVulnerabilities.push({
        severity: baseScore < 50 ? 'HIGH' : 'MEDIUM',
        factor: 'Base Salary Below Target Competitiveness',
        vulnerabilityRationale: `The offered base (${currency} ${baseSalary.toLocaleString()}) is below the calibrated market median (${currency} ${Math.round(calibratedMidpoint).toLocaleString()}), leaving candidate exposed to existing employer salary match.`,
        mitigationStrategy: `Increase base salary towards ${currency} ${Math.round(calibratedMidpoint).toLocaleString()} or allocate an offset sign-on bonus.`,
      });
    } else {
      strengths.push(`Strong base salary (${currency} ${baseSalary.toLocaleString()}) positioned competitively against market benchmark.`);
    }

    if (signOnScore < 60) {
      counterOfferVulnerabilities.push({
        severity: 'MEDIUM',
        factor: 'Lack of Immediate Sign-On Liquidity',
        vulnerabilityRationale: 'Absence of significant signing bonus reduces initial switching incentive and leaves candidate vulnerable to unvested bonus cliffs from current employer.',
        mitigationStrategy: `Add a 5-10% sign-on incentive (${currency} ${Math.round(baseSalary * 0.05).toLocaleString()} - ${currency} ${Math.round(baseSalary * 0.1).toLocaleString()}) to neutralize transition costs.`,
      });
    } else {
      strengths.push(`Attractive upfront signing bonus (${currency} ${signingBonus.toLocaleString()}) providing strong immediate switching incentive.`);
    }

    if (equityScore < 65) {
      counterOfferVulnerabilities.push({
        severity: 'MEDIUM',
        factor: 'Modest Long-Term Equity Upside',
        vulnerabilityRationale: `Equity valuation (${currency} ${equityValue.toLocaleString()}) is lower than top-tier expectations for ${level} engineering roles.`,
        mitigationStrategy: 'Enhance 4-year grant or introduce performance-based grant refresh milestones.',
      });
    } else {
      strengths.push(`Generous 4-year equity package (${currency} ${equityValue.toLocaleString()}) offering compelling long-term wealth creation.`);
    }

    if (workModelScore < 70) {
      counterOfferVulnerabilities.push({
        severity: workModelScore < 50 ? 'HIGH' : 'MEDIUM',
        factor: 'Workplace Inflexibility Friction',
        vulnerabilityRationale: `${selectedWorkModel} policy imposes commuting or relocation barriers, which is a leading trigger for offer declines in current market conditions.`,
        mitigationStrategy: 'Offer hybrid schedule with flexible core hours or remote arrangement with periodic team onsite gatherings.',
      });
    } else {
      strengths.push(`${selectedWorkModel} work model delivers high alignment with candidate lifestyle expectations.`);
    }

    if (sentimentScore >= 80) {
      strengths.push(`High candidate enthusiasm and technical screening alignment (${candidateScore}/100 match).`);
    }

    // Generate Dynamic Optimization Levers
    const optimizationLevers: OptimizationLever[] = [];

    // Lever 1: Base Salary Lift
    if (baseScore < 88) {
      const targetBase = Math.round((calibratedMidpoint * 1.05) / 1000) * 1000;
      const baseDiff = targetBase - baseSalary;
      if (baseDiff > 0) {
        const lift = Math.min(14, Math.max(5, Math.round((baseDiff / baseSalary) * 45)));
        optimizationLevers.push({
          id: 'lever-base-salary',
          pillar: 'baseSalary',
          title: 'Calibrate Base Salary to 75th Percentile',
          description: `Adjust base salary from ${currency} ${baseSalary.toLocaleString()} to ${currency} ${targetBase.toLocaleString()} to match market leadership.`,
          actionType: 'INCREASE_BASE',
          currentValue: baseSalary,
          recommendedValue: targetBase,
          expectedAcceptanceLift: lift,
          financialImpact: `+${currency} ${baseDiff.toLocaleString()}/yr`,
          suggestedPatch: {
            baseSalary: targetBase,
          },
        });
      }
    }

    // Lever 2: Sign-On Cash Bonus
    if (signOnScore < 85) {
      const recommendedSignOn = Math.max(
        signingBonus + 5000,
        Math.round((baseSalary * 0.08) / 1000) * 1000
      );
      const signOnDiff = recommendedSignOn - signingBonus;
      const lift = Math.min(11, Math.max(4, Math.round((signOnDiff / baseSalary) * 60)));
      optimizationLevers.push({
        id: 'lever-sign-on',
        pillar: 'signOn',
        title: signingBonus > 0 ? 'Increase Sign-On Cash Incentive' : 'Add Upfront Sign-On Incentive',
        description: `Allocate ${currency} ${recommendedSignOn.toLocaleString()} upfront cash incentive to overcome current employer retention bonuses and transition friction.`,
        actionType: 'ADD_SIGN_ON',
        currentValue: signingBonus,
        recommendedValue: recommendedSignOn,
        expectedAcceptanceLift: lift,
        financialImpact: `+${currency} ${signOnDiff.toLocaleString()} (One-Time)`,
        suggestedPatch: {
          signingBonus: recommendedSignOn,
        },
      });
    }

    // Lever 3: Equity Grant Boost
    if (equityScore < 85) {
      const recommendedEquity = Math.max(
        equityValue + 15000,
        Math.round((expectedEquityMidpoint * 1.15) / 5000) * 5000
      );
      const equityDiff = recommendedEquity - equityValue;
      optimizationLevers.push({
        id: 'lever-equity',
        pillar: 'equity',
        title: 'Enhance 4-Year Equity Incentive',
        description: `Increase long-term equity grant to ${currency} ${recommendedEquity.toLocaleString()} to anchor candidate long-term and safeguard against counter-offers.`,
        actionType: 'INCREASE_EQUITY',
        currentValue: equityValue,
        recommendedValue: recommendedEquity,
        expectedAcceptanceLift: 6,
        financialImpact: `+${currency} ${equityDiff.toLocaleString()} (4-Year Vest)`,
        suggestedPatch: {
          equityValue: recommendedEquity,
        },
      });
    }

    // Lever 4: Work Model Flexibility
    if (selectedWorkModel === 'ON_SITE') {
      optimizationLevers.push({
        id: 'lever-work-model-hybrid',
        pillar: 'workModel',
        title: 'Transition to Hybrid Flexibility',
        description: 'Provide 2-3 days remote flexibility per week to reduce commute resistance and substantially enhance acceptance odds.',
        actionType: 'ENABLE_HYBRID',
        currentValue: 'ON_SITE',
        recommendedValue: 'HYBRID',
        expectedAcceptanceLift: 12,
        financialImpact: 'Zero direct cost',
        suggestedPatch: {
          workModel: 'HYBRID',
        },
      });

      optimizationLevers.push({
        id: 'lever-work-model-remote',
        pillar: 'workModel',
        title: 'Transition to Full Remote Policy',
        description: 'Enable full remote work status, eliminating geographical constraints and maximizing counter-offer resilience.',
        actionType: 'ENABLE_REMOTE',
        currentValue: 'ON_SITE',
        recommendedValue: 'REMOTE',
        expectedAcceptanceLift: 16,
        financialImpact: 'Zero direct cost (potential travel stipend)',
        suggestedPatch: {
          workModel: 'REMOTE',
        },
      });
    } else if (selectedWorkModel === 'HYBRID') {
      optimizationLevers.push({
        id: 'lever-work-model-remote',
        pillar: 'workModel',
        title: 'Option for Full Remote Flexibility',
        description: 'Unlock full remote option for candidate if they face competing remote opportunities.',
        actionType: 'ENABLE_REMOTE',
        currentValue: 'HYBRID',
        recommendedValue: 'REMOTE',
        expectedAcceptanceLift: 5,
        financialImpact: 'Zero direct cost',
        suggestedPatch: {
          workModel: 'REMOTE',
        },
      });
    }

    const totalCompYear1 = baseSalary + Math.round(baseSalary * (bonusPercentage / 100)) + signingBonus;

    return {
      overallProbability: clampedProbability,
      riskLevel,
      confidenceScore,
      summaryRationale,
      pillars: {
        baseSalary: pillarBase,
        signOn: pillarSignOn,
        equity: pillarEquity,
        workModel: pillarWorkModel,
        sentimentFit: pillarSentiment,
      },
      counterOfferVulnerabilities,
      strengths,
      optimizationLevers,
      benchmarkContext: {
        marketMidpoint: salaryMidpoint,
        offeredBase: baseSalary,
        marketPercentile: Math.min(99, Math.max(10, Math.round(baseRatio * 50))),
        totalCompYear1,
        currency,
      },
    };
  }
}

export default new OfferService();
