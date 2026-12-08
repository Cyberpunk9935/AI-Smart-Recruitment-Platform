export type UserRole =
  | 'CANDIDATE'
  | 'HR'
  | 'RECRUITER'
  | 'HIRING_MANAGER'
  | 'INTERVIEWER'
  | 'ADMIN';

export type SelectableRole = 'CANDIDATE' | 'HR_RECRUITER' | 'INTERVIEWER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  avatar?: string | null;
  role: UserRole;
  accountStatus?: 'ACTIVE' | 'PENDING_APPROVAL' | 'REJECTED' | 'SUSPENDED' | string;
  requestedRole?: string | null;
  approvalNotes?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  candidateId?: string | null;
  isActive?: boolean;
  company?: string | null;
  createdAt?: string;
}

export interface RegisterAuthResult {
  user: User;
  token?: string;
  pendingApproval?: boolean;
  message?: string;
}

export interface AdminOverviewData {
  totalUsers: number;
  roles: {
    CANDIDATE: number;
    HR: number;
    RECRUITER: number;
    INTERVIEWER: number;
    ADMIN: number;
  };
  pendingRequestsCount: number;
  activeInvitationsCount: number;
  platform: {
    totalJobs: number;
    totalApplications: number;
    totalInterviews: number;
    totalAuditLogs: number;
  };
}

export interface InvitationEmailDelivery {
  sent: boolean;
  status: 'DELIVERED' | 'SIMULATED' | 'FAILED';
  messageId?: string;
  error?: string;
}

export interface IssuedRoleInvitation {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
  invitationCode: string;
  inviteUrl: string;
  emailDelivery?: InvitationEmailDelivery;
}

export interface RoleInvitationRecord {
  id: string;
  email: string;
  role: 'HR' | 'RECRUITER' | 'INTERVIEWER' | string;
  invitedBy: string;
  expiresAt: string;
  acceptedAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  userId?: string | null;
  userEmail?: string | null;
  role?: string | null;
  event: string;
  endpoint: string;
  method: string;
  statusCode: number;
  reason?: string | null;
  timestamp: string;
  ipAddress?: string | null;
}

export type CandidateStatus = 'NEW' | 'REVIEWED' | 'SCREENING' | 'INTERVIEWING' | 'OFFERED' | 'HIRED' | 'REJECTED';

export type SkillBadgeTier = 'TIER_A' | 'TIER_B' | 'TIER_C' | 'TIER_D';

export interface SkillUpdateRequest {
  id: string;
  candidateId: string;
  reason?: string | null;
  requestedSkills: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'FULFILLED' | string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  createdAt: string;
  candidate?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    skills: string[];
    skillsLocked: boolean;
    skillTestCompleted: boolean;
    canRetakeSkillTest: boolean;
    skillBadgeTier?: SkillBadgeTier | string | null;
    skillTestScore?: number | null;
    skillTestTakenAt?: string | null;
  } | null;
}

export interface CandidateSkillStatus {
  skills: string[];
  skillsLocked: boolean;
  skillsLockedAt?: string | null;
  skillTestCompleted: boolean;
  canRetakeSkillTest: boolean;
  skillBadgeTier?: SkillBadgeTier | string | null;
  skillTestScore?: number | null;
  skillTestTakenAt?: string | null;
  latestSkillUpdateRequest?: SkillUpdateRequest | null;
  latestSession?: {
    id: string;
    scorePercentage?: number | null;
    correctCount?: number | null;
    totalQuestions: number;
    badgeTier?: SkillBadgeTier | string | null;
    completedAt?: string | null;
  } | null;
}

export interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  location?: string;
  experience: number;
  skills: string[];
  skillsLocked?: boolean;
  skillsLockedAt?: string | null;
  skillTestCompleted?: boolean;
  canRetakeSkillTest?: boolean;
  skillBadgeTier?: SkillBadgeTier | string | null;
  skillTestScore?: number | null;
  skillTestTakenAt?: string | null;
  resumeUrl?: string;
  resumeText?: string;
  status: CandidateStatus;
  score: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  applications?: Application[];
  interviews?: Interview[];
  isEvaluated?: boolean;
  evaluationScore?: number | null;
  evaluationRecommendation?: string | null;
  preInterviewScore?: number | null;
  preInterviewEligible?: boolean | null;
}

export type JobStatus = 'OPEN' | 'CLOSED' | 'DRAFT' | 'ON_HOLD' | 'ARCHIVED';

export interface Job {
  id: string;
  title: string;
  company?: string | null;
  description: string;
  requirements: string[];
  skills: string[];
  preferredSkills?: string[];
  location: string;
  workMode?: 'REMOTE' | 'HYBRID' | 'ON_SITE' | string | null;
  employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | string | null;
  experienceRequired?: string | null;
  education?: string | null;
  vacancies?: number;
  responsibilities?: string | null;
  eligibility?: string | null;
  recruitmentProcess?: string | null;
  department: string;
  level: string;
  salary_min?: number | null;
  salary_max?: number | null;
  currency: string;
  status: JobStatus;
  closingDate?: string | null;
  createdAt: string;
  updatedAt: string;
  creator?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  applications?: Application[];
  _count?: {
    applications: number;
    screenings?: number;
  };
}

export type ApplicationStatus =
  | 'APPLIED'
  | 'SCREENING'
  | 'SCREENED'
  | 'INTERVIEWING'
  | 'SHORTLISTED'
  | 'OFFERED'
  | 'HIRED'
  | 'REJECTED';

export interface Application {
  id: string;
  candidateId: string;
  jobId: string;
  status: ApplicationStatus;
  appliedAt: string;
  notes?: string;
  candidate?: Candidate;
  job?: Job;
  screeningResult?: ScreeningResult;
  isEvaluated?: boolean;
  evaluationScore?: number | null;
  evaluationRecommendation?: string | null;
  preInterviewScore?: number | null;
  preInterviewEligible?: boolean | null;
}

export type InterviewType = 'PHONE_SCREEN' | 'TECHNICAL' | 'HR' | 'BEHAVIORAL' | 'FINAL';
export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';

export interface Interview {
  id: string;
  candidateId: string;
  applicationId: string;
  interviewerId: string;
  type: InterviewType;
  scheduledDate: string;
  duration: number;
  status: InterviewStatus;
  meetingLink?: string;
  notes?: string;
  feedbackScore?: number;
  feedbackNotes?: string;
  createdAt: string;
  candidate?: Candidate;
  interviewer?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  application?: {
    id: string;
    job?: {
      id: string;
      title: string;
      department?: string;
    };
  };
}

export type Recommendation = 'STRONG_MATCH' | 'MATCH' | 'WEAK_MATCH' | 'NO_MATCH';

export interface ScreeningResult {
  id: string;
  candidateId: string;
  jobId: string;
  score: number;
  matchPercentage: number;
  skillsMatched: string[];
  skillsMissing: string[];
  analysis: string;
  recommendation: Recommendation;
  createdAt: string;
  candidate?: Candidate;
  job?: Job;
}

export interface ParsedResumeData {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  location?: string;
  experience: number;
  skills: string[];
  education?: string[];
  summary?: string;
  rawText: string;
  extractionMethod?: 'PDF_TEXT' | 'PDF_OCR' | 'IMAGE_OCR' | 'DOCX' | 'PLAIN_TEXT' | string;
  ocrUsed?: boolean;
  pageCount?: number;
  extractedCharCount?: number;
  ocrConfidence?: number;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
}

export interface ResumeUploadResponse {
  candidate: Candidate;
  application?: Application | null;
  screening?: ScreeningResult | null;
  parsedMetadata: ParsedResumeData;
}

export interface DashboardMetrics {
  totalCandidates: number;
  totalJobs: number;
  activeJobs: number;
  totalApplications: number;
  totalInterviews: number;
  screenedCandidates: number;
  avgScore: number;
  avgMatchRate: number;
}

export interface DashboardSummary {
  metrics: DashboardMetrics;
  pipeline: {
    applications: Record<string, number>;
    candidates: Record<string, number>;
    interviews: Record<string, number>;
  };
  funnel?: {
    applied: number;
    screened: number;
    interviewed: number;
    shortlisted?: number;
    offered: number;
    hired: number;
    rejected: number;
  };
  recentApplications: Application[];
  upcomingInterviews: Interview[];
}

export interface CandidateComparisonEntry {
  candidate: Candidate;
  screening: ScreeningResult;
  rank: number;
  score: number;
  matchPercentage: number;
  recommendation: Recommendation;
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
    score1: string;
    score3: string;
    score5: string;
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

export type CompensationTierType = 'CONSERVATIVE' | 'COMPETITIVE' | 'AGGRESSIVE' | 'CUSTOM';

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
    score?: number;
  };
  job: {
    id: string;
    title: string;
    department: string;
    level: string;
    location?: string | null;
    salary_min?: number | null;
    salary_max?: number | null;
    currency: string;
  };
  applicationId?: string;
  interviewFeedback?: {
    count: number;
    averageScore: number;
  };
  marketContext: {
    experienceDeltaYears: number;
    scoreMultiplier: number;
    marketPercentileEstimate: string;
    hiringRecommendation: string;
  };
  tiers: {
    conservative: CompensationTierDetails;
    competitive: CompensationTierDetails;
    aggressive: CompensationTierDetails;
  };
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
  workModel: 'REMOTE' | 'HYBRID' | 'ON_SITE';
  officeLocation: string;
  compensation: CompensationTierDetails;
  letterMarkdown: string;
  createdAt: string;
}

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
  workModel?: 'REMOTE' | 'HYBRID' | 'ON_SITE';
  officeLocation?: string;
  additionalClauses?: string[];
}

export type EmailTemplateType =
  | 'APPLICATION_RECEIVED'
  | 'INTERVIEW_INVITATION'
  | 'INTERVIEW_RESCHEDULED'
  | 'INTERVIEW_REMINDER'
  | 'OFFER_LETTER'
  | 'STAGE_ADVANCEMENT'
  | 'REJECTION'
  | 'ROLE_INVITATION'
  | 'CUSTOM';

export interface EmailAttachment {
  filename: string;
  content?: string;
  path?: string;
  contentType?: string;
}

export interface EmailDispatchPayload {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject: string;
  html?: string;
  text?: string;
  templateType?: EmailTemplateType;
  context?: Record<string, any>;
  candidateId?: string;
  applicationId?: string;
  jobId?: string;
  interviewId?: string;
  includeIcsCalendar?: boolean;
  calendarDetails?: {
    title?: string;
    description?: string;
    location?: string;
    startDate: string;
    durationMinutes?: number;
    interviewerName?: string;
    interviewerEmail?: string;
  };
}

export interface CommunicationAuditRecord {
  id: string;
  to: string[];
  cc?: string[];
  subject: string;
  templateType: EmailTemplateType;
  candidateId?: string;
  applicationId?: string;
  jobId?: string;
  sentAt: string;
  status: 'DELIVERED' | 'SIMULATED' | 'FAILED';
  previewSnippet: string;
  messageId?: string;
}

export interface EmailDispatchResponse {
  success: boolean;
  messageId?: string;
  status: 'DELIVERED' | 'SIMULATED' | 'FAILED';
  previewUrl?: string;
  error?: string;
  auditRecord?: CommunicationAuditRecord;
}

export interface EmailPreviewResponse {
  subject: string;
  html: string;
  text: string;
}

export interface WebCalendarLinks {
  google: string;
  outlook: string;
  office365: string;
  yahoo: string;
  icsDataUri?: string;
}

export interface EmailTemplateMetadata {
  id: EmailTemplateType;
  name: string;
  description: string;
  defaultSubject: string;
  placeholders: {
    key: string;
    label: string;
    description: string;
    example: string;
  }[];
}

export type OnboardingStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'READY' | 'COMPLETED';
export type OnboardingTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type OnboardingTaskCategory =
  | 'IT_HARDWARE'
  | 'WORKSPACE_ACCESS'
  | 'COMPLIANCE_DOCS'
  | 'PAYROLL_BENEFITS'
  | 'TEAM_ORIENTATION';

export interface OnboardingTask {
  id: string;
  planId: string;
  category: OnboardingTaskCategory;
  title: string;
  description?: string | null;
  assignee: string;
  status: OnboardingTaskStatus;
  dueDate?: string | null;
  completedAt?: string | null;
}

export interface OnboardingPlan {
  id: string;
  candidateId?: string | null;
  applicationId?: string | null;
  candidateName: string;
  candidateEmail: string;
  roleTitle: string;
  department: string;
  workModel: 'REMOTE' | 'HYBRID' | 'ON_SITE' | string;
  startDate: string;
  status: OnboardingStatus;
  progress: number;
  mentorName?: string | null;
  mentorEmail?: string | null;
  welcomeEmailSent: boolean;
  welcomeEmailSentAt?: string | null;
  welcomeScheduledAt?: string | null;
  notes?: string | null;
  tasks: OnboardingTask[];
  createdAt: string;
}

export interface OnboardingListResponse {
  plans: OnboardingPlan[];
  summary: {
    total: number;
    active: number;
    readyForDayOne: number;
    completed: number;
    avgProgress: number;
  };
}

export interface ExperienceGuidance {
  years: number | null;
  levelCode: string | null;
  levelLabel: string;
}

export interface CareerRelatedJob {
  id: string;
  title: string;
  company?: string | null;
  department: string;
  level: string;
  employmentType: string;
  workMode: string;
  location: string;
  salary_min?: number | null;
  salary_max?: number | null;
  currency: string;
  requirements: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  description: string;
  postedDate?: string;
}

export interface CareerRoleSuggestion {
  id: string;
  title: string;
  category: string;
  description: string;
  matchPercentage: number;
  coreSkills: string[];
  preferredSkills: string[];
  matchedSkills: string[];
  matchedCoreSkills: string[];
  matchedPreferredSkills: string[];
  missingCoreSkills: string[];
  missingPreferredSkills: string[];
  missingSkills: string[];
  explanation: string;
  suggestedLevel: ExperienceGuidance;
  totalOpenJobsCount: number;
  filteredOpenJobsCount: number;
  availableEmploymentTypes: string[];
  relatedJobs: CareerRelatedJob[];
}

export interface CareerExplorerData {
  hasSavedSkills: boolean;
  candidateSkills: string[];
  skillsLocked: boolean;
  experienceGuidance: ExperienceGuidance;
  appliedEmploymentType: string;
  supportedEmploymentTypes: Array<{ value: string; label: string }>;
  totalOpenJobsAvailable: number;
  suggestedDefaultRoleId: string | null;
  roles: CareerRoleSuggestion[];
}

export interface CareerEmploymentTypeCount {
  type: string;
  label: string;
  count: number;
}

export interface CareerRoleJobsData {
  roleId: string;
  roleTitle: string;
  totalMatchedForRole: number;
  totalFilteredCount: number;
  page: number;
  limit: number;
  totalPages: number;
  appliedFilters: {
    search: string;
    employmentType: string;
    workMode: string;
    location: string;
  };
  employmentTypeCounts: CareerEmploymentTypeCount[];
  availableEmploymentTypes: string[];
  availableWorkModes: string[];
  jobs: CareerRelatedJob[];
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

export interface GeneratedJobDraftResult {
  description: string;
  responsibilities: string;
  requirements: string[];
  skills: string[];
  preferredSkills: string[];
  experienceRequired: string;
  education: string;
  eligibility: string;
  recruitmentProcess: string;
  salaryBand: {
    currency: string;
    salary_min: number;
    salary_max: number;
    midpoint: number;
    currentStatus: 'UNSPECIFIED' | 'BELOW_MARKET' | 'COMPETITIVE' | 'ABOVE_MARKET';
    recommendation: string;
  };
}




