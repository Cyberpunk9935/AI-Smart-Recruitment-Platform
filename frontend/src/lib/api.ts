import {
  User,
  UserRole,
  SelectableRole,
  RegisterAuthResult,
  AdminOverviewData,
  IssuedRoleInvitation,
  RoleInvitationRecord,
  AuditLogRecord,
  Candidate,
  CandidateSkillStatus,
  Job,
  SkillUpdateRequest,
  Application,
  Interview,
  ScreeningResult,
  DashboardSummary,
  ParsedResumeData,
  ResumeUploadResponse,
  CandidateComparisonResult,
  InterviewPlaybook,
  CompensationBenchmarkResponse,
  OfferPackage,
  GenerateOfferInput,
  AcceptanceRiskReport,
  AcceptanceRiskInput,
  EmailDispatchPayload,
  EmailDispatchResponse,
  EmailPreviewResponse,
  WebCalendarLinks,
  CommunicationAuditRecord,
  EmailTemplateMetadata,
  EmailTemplateType,
  OnboardingListResponse,
  OnboardingPlan,
  OnboardingTaskStatus,
  CandidateAtsFitResult,
  GeneratedJobDraftResult,
} from '@/types';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export interface ApiValidationDetail {
  path?: (string | number)[];
  message: string;
}

export class ApiError extends Error {
  status: number;
  details?: ApiValidationDetail[];

  constructor(message: string, status: number, details?: ApiValidationDetail[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

class ApiClient {
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      credentials: 'include',
      headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new ApiError(
        data.error || data.message || `HTTP error! status: ${response.status}`,
        response.status,
        Array.isArray(data.details) ? data.details : undefined
      );
    }

    return data.data !== undefined ? data.data : data;
  }

  async get(endpoint: string, options?: any): Promise<{ data: any }> {
    const headers: Record<string, string> = {
      ...(options?.headers as Record<string, string>),
    };

    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method: 'GET',
      ...options,
      credentials: 'include',
      headers,
    });

    if (options?.responseType === 'blob') {
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP error! status: ${response.status}`);
      }
      const blob = await response.blob();
      return { data: blob };
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || `HTTP error! status: ${response.status}`);
    }

    return { data };
  }

  async post(endpoint: string, body?: any, options?: any): Promise<{ data: any }> {
    const isForm = body instanceof FormData;
    const headers: Record<string, string> = {
      ...(options?.headers as Record<string, string>),
    };
    if (!isForm && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method: 'POST',
      ...options,
      credentials: 'include',
      headers,
      body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || data.message || `HTTP error! status: ${response.status}`);
    }

    return { data };
  }

  // --- Auth APIs ---
  async login(credentials: {
    email: string;
    password: string;
    phone?: string;
    rememberMe?: boolean;
    selectedRole?: SelectableRole;
  }): Promise<{ user: User; token: string }> {
    return this.request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  }

  async sendCandidateVerificationCode(payload: {
    email: string;
    firstName?: string;
  }): Promise<{
    success: boolean;
    message: string;
    expiresInMinutes: number;
    emailDelivery?: { sent: boolean; status: string; error?: string };
  }> {
    return this.request('/auth/send-verification-code', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async register(userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    selectedRole?: SelectableRole;
    requestedSubRole?: 'HR' | 'RECRUITER';
    invitationCode?: string;
    approvalNotes?: string;
    verificationCode?: string;
  }): Promise<RegisterAuthResult> {
    return this.request<RegisterAuthResult>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async validateInvitation(
    code: string,
    email?: string
  ): Promise<{ valid: boolean; email?: string; role?: string; expiresAt?: string }> {
    const params = new URLSearchParams({ code });
    if (email) params.set('email', email);
    return this.request<{ valid: boolean; email?: string; role?: string; expiresAt?: string }>(
      `/auth/invitations/validate?${params.toString()}`
    );
  }

  async logout(): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/auth/logout', {
      method: 'POST',
    });
  }

  async forgotPassword(email: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async validateResetToken(token: string): Promise<{ valid: boolean }> {
    return this.request<{ valid: boolean }>(
      `/auth/reset-password/validate?token=${encodeURIComponent(token)}`
    );
  }

  async resetPassword(token: string, password: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    });
  }

  async getCurrentUser(): Promise<User> {
    return this.request<User>('/auth/me', { cache: 'no-store' });
  }

  // --- Candidate APIs ---
  async getCandidates(params?: {
    status?: string;
    minScore?: number;
    skill?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ candidates: Candidate[]; pagination: any }> {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== '') query.append(key, String(val));
      });
    }
    return this.request<{ candidates: Candidate[]; pagination: any }>(
      `/candidates${query.toString() ? `?${query.toString()}` : ''}`
    );
  }

  async getCandidateById(id: string): Promise<Candidate> {
    return this.request<Candidate>(`/candidates/${id}`);
  }

  async getMyCandidateProfile(): Promise<Candidate> {
    return this.request<Candidate>('/candidates/me', { cache: 'no-store' });
  }

  async getMyCareerExplorer(params?: {
    employmentType?: string;
    limit?: number;
    includeJobs?: boolean;
  }): Promise<import('@/types').CareerExplorerData> {
    const query = new URLSearchParams();
    if (params?.employmentType && params.employmentType !== 'ALL') {
      query.append('employmentType', params.employmentType);
    }
    if (params?.limit) {
      query.append('limit', String(params.limit));
    }
    if (params?.includeJobs === false) {
      query.append('includeJobs', 'false');
    }
    const qs = query.toString();
    return this.request<import('@/types').CareerExplorerData>(
      `/candidates/me/career-explorer${qs ? `?${qs}` : ''}`
    );
  }

  async getCareerRoleJobs(
    roleId: string,
    params?: {
      search?: string;
      employmentType?: string;
      workMode?: string;
      location?: string;
      page?: number;
      limit?: number;
      signal?: AbortSignal;
    }
  ): Promise<import('@/types').CareerRoleJobsData> {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.append('search', params.search.trim());
    if (params?.employmentType && params.employmentType !== 'ALL') {
      query.append('employmentType', params.employmentType);
    }
    if (params?.workMode && params.workMode !== 'ALL') {
      query.append('workMode', params.workMode);
    }
    if (params?.location?.trim()) query.append('location', params.location.trim());
    if (params?.page && params.page > 0) query.append('page', String(params.page));
    if (params?.limit && params.limit > 0) query.append('limit', String(params.limit));
    const qs = query.toString();
    return this.request<import('@/types').CareerRoleJobsData>(
      `/candidates/me/career-explorer/roles/${encodeURIComponent(roleId)}/jobs${qs ? `?${qs}` : ''}`,
      params?.signal ? { signal: params.signal } : {}
    );
  }

  async updateMyCandidateProfile(data: Record<string, any>): Promise<Candidate> {
    return this.request<Candidate>('/candidates/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async getMyAtsFitCheck(jobId: string): Promise<CandidateAtsFitResult> {
    return this.request<CandidateAtsFitResult>(
      `/candidates/me/ats-fit/${encodeURIComponent(jobId)}`,
      { cache: 'no-store' }
    );
  }

  async getMySkillStatus(): Promise<CandidateSkillStatus> {
    return this.request<CandidateSkillStatus>('/candidates/me/skill-status');
  }

  async confirmMySkills(skills?: string[]): Promise<Candidate> {
    return this.request<Candidate>('/candidates/me/confirm-skills', {
      method: 'POST',
      body: JSON.stringify({ skills }),
    });
  }

  async requestSkillUpdate(payload: {
    reason: string;
    requestedSkills?: string[];
  }): Promise<SkillUpdateRequest> {
    return this.request<SkillUpdateRequest>('/candidates/me/request-skill-update', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getMySavedJobs(): Promise<Job[]> {
    return this.request<Job[]>('/candidates/me/saved-jobs');
  }

  async toggleSavedJob(jobId: string): Promise<{ saved: boolean; savedJobIds: string[] }> {
    return this.request<{ saved: boolean; savedJobIds: string[] }>(
      `/candidates/me/saved-jobs/${jobId}`,
      { method: 'POST' }
    );
  }

  async createCandidate(data: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    location?: string;
    experience: number;
    skills: string[];
    resumeText?: string;
    notes?: string;
  }): Promise<Candidate> {
    return this.request<Candidate>('/candidates', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCandidate(id: string, data: Partial<Candidate>): Promise<Candidate> {
    return this.request<Candidate>(`/candidates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteCandidate(id: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/candidates/${id}`, {
      method: 'DELETE',
    });
  }

  async parseResume(file: File): Promise<ParsedResumeData> {
    const formData = new FormData();
    formData.append('resume', file);
    return this.request<ParsedResumeData>('/candidates/parse-resume', {
      method: 'POST',
      body: formData,
    });
  }

  async uploadCandidateResume(
    file: File,
    options?: {
      jobId?: string;
      customData?: Partial<ParsedResumeData>;
    }
  ): Promise<ResumeUploadResponse> {
    const formData = new FormData();
    formData.append('resume', file);
    if (options?.jobId) {
      formData.append('jobId', options.jobId);
    }
    if (options?.customData) {
      if (options.customData.firstName) formData.append('firstName', options.customData.firstName);
      if (options.customData.lastName) formData.append('lastName', options.customData.lastName);
      if (options.customData.email) formData.append('email', options.customData.email);
      if (options.customData.phone) formData.append('phone', options.customData.phone);
      if (options.customData.location) formData.append('location', options.customData.location);
      if (options.customData.experience !== undefined) formData.append('experience', String(options.customData.experience));
      if (options.customData.skills) formData.append('skills', JSON.stringify(options.customData.skills));
    }

    return this.request<ResumeUploadResponse>('/candidates/upload-resume', {
      method: 'POST',
      body: formData,
    });
  }

  // --- Job APIs ---
  async getJobs(params?: {
    status?: string;
    department?: string;
    level?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ jobs: Job[]; pagination: any }> {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== '') query.append(key, String(val));
      });
    }
    return this.request<{ jobs: Job[]; pagination: any }>(
      `/jobs${query.toString() ? `?${query.toString()}` : ''}`
    );
  }

  async getJobById(id: string): Promise<Job> {
    return this.request<Job>(`/jobs/${id}`);
  }

  async createJob(data: {
    title: string;
    company?: string;
    description: string;
    requirements?: string[];
    skills?: string[];
    preferredSkills?: string[];
    location?: string;
    workMode?: 'REMOTE' | 'HYBRID' | 'ON_SITE';
    employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
    experienceRequired?: string;
    education?: string;
    vacancies?: number;
    responsibilities?: string;
    eligibility?: string;
    recruitmentProcess?: string;
    department: string;
    level: string;
    salary_min?: number | null;
    salary_max?: number | null;
    currency?: string;
    status?: 'DRAFT' | 'OPEN' | 'ON_HOLD';
    closingDate?: string | null;
  }): Promise<Job> {
    return this.request<Job>('/jobs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateJob(id: string, data: Partial<Job>): Promise<Job> {
    return this.request<Job>(`/jobs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async updateJobStatus(id: string, status: Job['status']): Promise<Job> {
    return this.request<Job>(`/jobs/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async deleteJob(id: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/jobs/${id}`, {
      method: 'DELETE',
    });
  }

  async generateJobAiDraft(payload: {
    title: string;
    department?: string;
    level?: string;
    workMode?: 'REMOTE' | 'HYBRID' | 'ON_SITE';
    employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
    location?: string;
    currency?: string;
    skills?: string[];
    currentMinSalary?: number | null;
    currentMaxSalary?: number | null;
  }): Promise<GeneratedJobDraftResult> {
    return this.request<GeneratedJobDraftResult>('/jobs/ai-draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // --- Application APIs ---
  async getApplications(params?: {
    jobId?: string;
    candidateId?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ applications: Application[]; pagination: any } | Application[]> {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== '') query.append(key, String(val));
      });
    }
    return this.request<{ applications: Application[]; pagination: any } | Application[]>(
      `/applications${query.toString() ? `?${query.toString()}` : ''}`
    );
  }

  async getApplicationById(id: string): Promise<Application> {
    return this.request<Application>(`/applications/${id}`);
  }

  async createApplication(data: { candidateId: string; jobId: string; notes?: string }): Promise<Application> {
    return this.request<Application>('/applications', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateApplication(id: string, data: { status?: string; notes?: string }): Promise<Application> {
    return this.request<Application>(`/applications/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async updateApplicationStatus(id: string, status: string, notes?: string): Promise<Application> {
    return this.updateApplication(id, { status, notes });
  }

  // --- AI Screening APIs ---
  async getScreenings(): Promise<ScreeningResult[]> {
    return this.request<ScreeningResult[]>('/screening');
  }

  async screenCandidate(data: { candidateId: string; jobId: string }): Promise<ScreeningResult> {
    return this.request<ScreeningResult>('/screening/screen', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async runScreening(candidateId: string, jobId: string): Promise<ScreeningResult> {
    return this.screenCandidate({ candidateId, jobId });
  }

  async screenAllApplicants(jobId: string): Promise<ScreeningResult[]> {
    return this.request<ScreeningResult[]>(`/screening/job/${jobId}/screen-all`, {
      method: 'POST',
    });
  }

  async getScreeningsByJob(jobId: string): Promise<ScreeningResult[]> {
    return this.request<ScreeningResult[]>(`/screening/job/${jobId}`);
  }

  async getScreeningsByCandidate(candidateId: string): Promise<ScreeningResult[]> {
    return this.request<ScreeningResult[]>(`/screening/candidate/${candidateId}`);
  }

  async getScreeningById(id: string): Promise<ScreeningResult> {
    return this.request<ScreeningResult>(`/screening/${id}`);
  }

  async compareCandidates(data: { jobId: string; candidateIds: string[] }): Promise<CandidateComparisonResult> {
    return this.request<CandidateComparisonResult>('/screening/compare', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Interview APIs ---
  async getAvailableInterviewers(): Promise<
    Array<{
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      role: string;
      company?: string | null;
    }>
  > {
    return this.request('/interviews/interviewers');
  }

  async getInterviews(params?: { candidateId?: string; status?: string; type?: string }): Promise<Interview[]> {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== '') query.append(key, String(val));
      });
    }
    return this.request<Interview[]>(
      `/interviews${query.toString() ? `?${query.toString()}` : ''}`
    );
  }

  async scheduleInterview(data: {
    candidateId?: string;
    jobId?: string;
    assessmentId?: string;
    applicationId?: string;
    interviewerId?: string;
    type?: string;
    scheduledDate: string;
    duration?: number;
    meetingLink?: string;
    notifyCandidate?: boolean;
    notifyInterviewer?: boolean;
  }): Promise<Interview> {
    return this.request<Interview>('/interviews', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async createInterview(data: {
    candidateId?: string;
    jobId?: string;
    assessmentId?: string;
    applicationId?: string;
    interviewerId?: string;
    type?: string;
    scheduledDate: string;
    duration?: number;
    meetingLink?: string;
    notifyCandidate?: boolean;
    notifyInterviewer?: boolean;
  }): Promise<Interview> {
    return this.scheduleInterview(data);
  }

  async updateInterview(id: string, data: Partial<Interview>): Promise<Interview> {
    return this.request<Interview>(`/interviews/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async submitInterviewFeedback(
    id: string,
    data: {
      feedbackScore: number;
      technicalScore?: number;
      communicationScore?: number;
      problemSolvingScore?: number;
      recommendation?: 'STRONG_HIRE' | 'HIRE' | 'HOLD' | 'NO_HIRE';
      feedbackNotes: string;
    }
  ): Promise<Interview> {
    return this.request<Interview>(`/interviews/${id}/feedback`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateInterviewStatus(id: string, status: string): Promise<Interview> {
    return this.request<Interview>(`/interviews/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  }

  async generateInterviewPlaybook(data: {
    candidateId: string;
    jobId?: string;
    applicationId?: string;
    interviewId?: string;
  }): Promise<InterviewPlaybook> {
    return this.request<InterviewPlaybook>('/interviews/generate-playbook', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Offer & Compensation APIs ---
  async calculateCompensationBenchmark(data: {
    candidateId: string;
    jobId?: string;
    applicationId?: string;
  }): Promise<CompensationBenchmarkResponse> {
    return this.request<CompensationBenchmarkResponse>('/offers/benchmark', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async generateOffer(data: GenerateOfferInput): Promise<OfferPackage> {
    return this.request<OfferPackage>('/offers/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async extendOffer(data: {
    applicationId?: string;
    candidateId?: string;
    jobId?: string;
    offerDetails: OfferPackage;
    notes?: string;
    sendEmail?: boolean;
    recruiterName?: string;
  }): Promise<any> {
    return this.request<any>('/offers/extend', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async analyzeOfferRisk(data: AcceptanceRiskInput): Promise<AcceptanceRiskReport> {
    return this.request<AcceptanceRiskReport>('/offers/risk-analysis', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Candidate Communication & Calendar APIs ---
  async sendCommunication(data: EmailDispatchPayload): Promise<EmailDispatchResponse> {
    return this.request<EmailDispatchResponse>('/communications/send', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async previewCommunication(data: {
    template?: EmailTemplateType;
    subject?: string;
    html?: string;
    text?: string;
    context?: Record<string, any>;
  }): Promise<EmailPreviewResponse> {
    return this.request<EmailPreviewResponse>('/communications/preview', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getCommunicationTemplates(): Promise<{ templates: EmailTemplateMetadata[] }> {
    return this.request<{ templates: EmailTemplateMetadata[] }>('/communications/templates');
  }

  async getCalendarLinks(interviewId: string): Promise<WebCalendarLinks> {
    return this.request<WebCalendarLinks>(`/communications/calendar/${interviewId}/links`);
  }

  async getCommunicationHistory(params?: {
    candidateId?: string;
    applicationId?: string;
  }): Promise<CommunicationAuditRecord[]> {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== '') query.append(key, String(val));
      });
    }
    return this.request<CommunicationAuditRecord[]>(
      `/communications/history${query.toString() ? `?${query.toString()}` : ''}`
    );
  }

  // --- Analytics APIs ---
  async getDashboardSummary(): Promise<DashboardSummary> {
    return this.request<DashboardSummary>('/analytics/dashboard');
  }

  // --- Onboarding & Provisioning APIs ---
  async getOnboardingPlans(params?: { status?: string; search?: string }): Promise<OnboardingListResponse> {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') query.append('status', params.status);
    if (params?.search) query.append('search', params.search);
    return this.request<OnboardingListResponse>(
      `/onboarding${query.toString() ? `?${query.toString()}` : ''}`
    );
  }

  async createOnboardingPlan(data: {
    candidateName: string;
    candidateEmail: string;
    roleTitle: string;
    department?: string;
    workModel?: 'REMOTE' | 'HYBRID' | 'ON_SITE';
    startDate?: string;
    mentorName?: string;
    mentorEmail?: string;
    notes?: string;
  }): Promise<OnboardingPlan> {
    return this.request<OnboardingPlan>('/onboarding', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateOnboardingTaskStatus(taskId: string, status: OnboardingTaskStatus): Promise<OnboardingPlan> {
    return this.request<OnboardingPlan>(`/onboarding/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async assignOnboardingMentor(
    planId: string,
    data: { mentorName: string; mentorEmail?: string }
  ): Promise<OnboardingPlan> {
    return this.request<OnboardingPlan>(`/onboarding/${planId}/mentor`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async sendOnboardingWelcome(
    planId: string,
    data?: { scheduledFor?: string; customMessage?: string }
  ): Promise<{ plan: OnboardingPlan; emailDispatch: EmailDispatchResponse }> {
    return this.request<{ plan: OnboardingPlan; emailDispatch: EmailDispatchResponse }>(
      `/onboarding/${planId}/welcome`,
      {
        method: 'POST',
        body: JSON.stringify(data || {}),
      }
    );
  }

  async getOnboardingDocuments(): Promise<any[]> {
    return this.request<any[]>('/onboarding/documents');
  }

  async uploadOnboardingDocument(data: {
    docType: string;
    file?: File;
    fileName?: string;
    notes?: string;
    planId?: string;
  }): Promise<any> {
    if (data.file) {
      const formData = new FormData();
      formData.append('docType', data.docType);
      formData.append('file', data.file);
      formData.append('fileName', data.fileName?.trim() || data.file.name);
      if (data.notes) formData.append('notes', data.notes);
      if (data.planId) formData.append('planId', data.planId);
      return this.request('/onboarding/documents', {
        method: 'POST',
        body: formData,
      });
    }
    return this.request('/onboarding/documents', {
      method: 'POST',
      body: JSON.stringify({
        docType: data.docType,
        fileName: data.fileName || '',
        notes: data.notes,
        planId: data.planId,
      }),
    });
  }

  async reviewOnboardingDocument(
    id: string,
    status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED',
    notes?: string
  ): Promise<any> {
    return this.request(`/onboarding/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    });
  }

  // --- Admin Management & RBAC Audit APIs ---
  async getAdminOverview(): Promise<AdminOverviewData> {
    return this.request<AdminOverviewData>('/admin/overview');
  }

  async getAdminUsers(params?: {
    search?: string;
    role?: string;
    status?: string;
  }): Promise<User[]> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.role) query.set('role', params.role);
    if (params?.status) query.set('status', params.status);
    return this.request<User[]>(
      `/admin/users${query.toString() ? `?${query.toString()}` : ''}`
    );
  }

  async updateAdminUserRole(userId: string, role: UserRole): Promise<User> {
    return this.request<User>(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  }

  async updateAdminUserStatus(
    userId: string,
    isActive: boolean,
    accountStatus?: 'ACTIVE' | 'SUSPENDED' | 'REJECTED'
  ): Promise<User> {
    return this.request<User>(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive, accountStatus }),
    });
  }

  async getAdminAccessRequests(): Promise<User[]> {
    return this.request<User[]>('/admin/access-requests');
  }

  async approveAccessRequest(
    userId: string,
    role?: 'HR' | 'RECRUITER' | 'INTERVIEWER'
  ): Promise<User> {
    return this.request<User>(`/admin/access-requests/${userId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  }

  async rejectAccessRequest(userId: string): Promise<User> {
    return this.request<User>(`/admin/access-requests/${userId}/reject`, {
      method: 'POST',
    });
  }

  async getAdminInvitations(): Promise<RoleInvitationRecord[]> {
    return this.request<RoleInvitationRecord[]>('/admin/invitations');
  }

  async createAdminInvitation(payload: {
    email: string;
    role: 'HR' | 'RECRUITER' | 'INTERVIEWER';
    expiresInDays?: number;
    customMessage?: string;
  }): Promise<IssuedRoleInvitation> {
    return this.request<IssuedRoleInvitation>('/admin/invitations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async resendAdminInvitation(
    id: string,
    payload?: {
      expiresInDays?: number;
      customMessage?: string;
    }
  ): Promise<IssuedRoleInvitation> {
    return this.request<IssuedRoleInvitation>(`/admin/invitations/${id}/resend`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  }

  async revokeAdminInvitation(id: string): Promise<{ success: boolean; message: string }> {
    return this.request(`/admin/invitations/${id}`, {
      method: 'DELETE',
    });
  }

  async getAdminAuditLogs(limit: number = 50): Promise<AuditLogRecord[]> {
    return this.request<AuditLogRecord[]>(`/admin/audit-logs?limit=${limit}`);
  }

  async getAdminSkillUpdateRequests(status: string = 'ALL'): Promise<SkillUpdateRequest[]> {
    return this.request<SkillUpdateRequest[]>(
      `/admin/skill-update-requests?status=${encodeURIComponent(status)}`
    );
  }

  async approveSkillUpdateRequest(id: string, reviewNotes?: string): Promise<any> {
    return this.request(`/admin/skill-update-requests/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reviewNotes }),
    });
  }

  async rejectSkillUpdateRequest(id: string, reviewNotes?: string): Promise<any> {
    return this.request(`/admin/skill-update-requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reviewNotes }),
    });
  }

  // --- Account Profile & Password APIs ---
  async updateProfile(payload: {
    firstName?: string;
    lastName?: string;
    phone?: string | null;
    company?: string | null;
    avatar?: string | null;
  }): Promise<User> {
    return this.request<User>('/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ success?: boolean; message: string }> {
    return this.request<{ success?: boolean; message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // --- Notifications APIs ---
  async getNotifications(limit: number = 30): Promise<{
    notifications: Array<{
      id: string;
      userId: string;
      title: string;
      message: string;
      type: string;
      link?: string | null;
      isRead: boolean;
      createdAt: string;
    }>;
    unreadCount: number;
  }> {
    return this.request(`/notifications?limit=${limit}`);
  }

  async markNotificationRead(id: string): Promise<any> {
    return this.request(`/notifications/${id}/read`, { method: 'PATCH' });
  }

  async markAllNotificationsRead(): Promise<{ updatedCount: number }> {
    return this.request('/notifications/read-all', { method: 'PATCH' });
  }
}

export const api = new ApiClient();
