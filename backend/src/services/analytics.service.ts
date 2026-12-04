import prisma from '@config/prisma';

function subDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() - days);
  return result;
}

function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function endOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

export interface AnalyticsFilterInput {
  startDate?: Date;
  endDate?: Date;
  department?: string;
  jobId?: string;
  status?: string;
  company?: string;
}

function parseJsonList(val?: string | null): string[] {
  if (!val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

class AnalyticsService {
  private buildApplicationWhere(filters: AnalyticsFilterInput = {}) {
    const dateFrom = filters.startDate || subDays(new Date(), 365);
    const dateTo = filters.endDate || new Date();

    const where: any = {
      appliedAt: {
        gte: startOfDay(dateFrom),
        lte: endOfDay(dateTo),
      },
    };

    if (filters.jobId) where.jobId = filters.jobId;
    if (filters.status) where.status = filters.status;
    if (filters.department || filters.company) {
      where.job = {
        ...(filters.department ? { department: filters.department } : {}),
        ...(filters.company ? { company: filters.company } : {}),
      };
    }

    return { where, dateFrom, dateTo };
  }

  async getFunnelMetrics(
    startDate?: Date,
    endDate?: Date,
    extraFilters: Omit<AnalyticsFilterInput, 'startDate' | 'endDate'> = {}
  ) {
    const { where } = this.buildApplicationWhere({ startDate, endDate, ...extraFilters });

    const applications = await prisma.application.findMany({
      where,
      include: {
        _count: { select: { interviews: true } },
      },
    });

    const screenedStatuses = new Set([
      'SCREENING',
      'SCREENED',
      'SHORTLISTED',
      'INTERVIEWING',
      'OFFERED',
      'HIRED',
    ]);

    const appPairs = applications.map((a) => ({
      candidateId: a.candidateId,
      jobId: a.jobId,
    }));
    const matchingScreenings =
      appPairs.length > 0
        ? await prisma.screeningResult.findMany({
            where: {
              candidateId: { in: Array.from(new Set(appPairs.map((p) => p.candidateId))) },
              jobId: { in: Array.from(new Set(appPairs.map((p) => p.jobId))) },
            },
            select: { candidateId: true, jobId: true },
          })
        : [];
    const screenedPairSet = new Set(
      matchingScreenings.map((s) => `${s.candidateId}::${s.jobId}`)
    );

    const applied = applications.length;
    const screened = applications.filter(
      (app) =>
        screenedPairSet.has(`${app.candidateId}::${app.jobId}`) ||
        screenedStatuses.has(app.status)
    ).length;
    const interviewed = applications.filter(
      (app) =>
        app._count.interviews > 0 ||
        ['INTERVIEWING', 'OFFERED', 'HIRED'].includes(app.status)
    ).length;
    const shortlisted = applications.filter((app) => app.status === 'SHORTLISTED').length;
    const offered = applications.filter((app) =>
      ['OFFERED', 'HIRED'].includes(app.status)
    ).length;
    const hired = applications.filter((app) => app.status === 'HIRED').length;
    const rejected = applications.filter((app) => app.status === 'REJECTED').length;

    return {
      applied,
      screened,
      interviewed,
      shortlisted,
      offered,
      hired,
      rejected,
      conversionRates: {
        appliedToScreened: applied > 0 ? Number(((screened / applied) * 100).toFixed(1)) : 0,
        screenedToInterview:
          screened > 0 ? Number(((interviewed / screened) * 100).toFixed(1)) : 0,
        interviewToOffer:
          interviewed > 0 ? Number((((offered + hired) / interviewed) * 100).toFixed(1)) : 0,
        offerToHired:
          offered + hired > 0 ? Number(((hired / (offered + hired)) * 100).toFixed(1)) : 0,
      },
    };
  }

  async getTimeToHireMetrics(
    startDate?: Date,
    endDate?: Date,
    extraFilters: Omit<AnalyticsFilterInput, 'startDate' | 'endDate'> = {}
  ) {
    const { where } = this.buildApplicationWhere({ startDate, endDate, ...extraFilters });

    const applications = await prisma.application.findMany({
      where: {
        ...where,
        status: { in: ['HIRED', 'OFFERED'] },
      },
      include: { job: true },
    });

    const timeToHireByDept: Record<string, number[]> = {};
    const timeToHireByLevel: Record<string, number[]> = {};

    applications.forEach((app) => {
      const days = Math.max(
        0,
        Math.floor((app.updatedAt.getTime() - app.appliedAt.getTime()) / (1000 * 60 * 60 * 24))
      );

      if (app.job?.department) {
        timeToHireByDept[app.job.department] = timeToHireByDept[app.job.department] || [];
        timeToHireByDept[app.job.department].push(days);
      }
      if (app.job?.level) {
        timeToHireByLevel[app.job.level] = timeToHireByLevel[app.job.level] || [];
        timeToHireByLevel[app.job.level].push(days);
      }
    });

    const calculateStats = (values: number[]) => {
      if (values.length === 0) return { avg: 0, min: 0, max: 0 };
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      return {
        avg: Math.round(avg),
        min: Math.min(...values),
        max: Math.max(...values),
      };
    };

    return {
      byDepartment: Object.entries(timeToHireByDept).reduce(
        (acc, [dept, times]) => ({ ...acc, [dept]: calculateStats(times) }),
        {}
      ),
      byLevel: Object.entries(timeToHireByLevel).reduce(
        (acc, [level, times]) => ({ ...acc, [level]: calculateStats(times) }),
        {}
      ),
    };
  }

  async getCostPerHireMetrics(averageCostPerPosting: number = 500) {
    const [hiredCount, jobPostings, totalApplications] = await Promise.all([
      prisma.application.count({ where: { status: 'HIRED' } }),
      prisma.job.count(),
      prisma.application.count(),
    ]);

    const totalCost = jobPostings * averageCostPerPosting;
    const costPerHire = hiredCount > 0 ? Math.round(totalCost / hiredCount) : 0;
    const costPerApplication =
      totalApplications > 0 ? Math.round(totalCost / totalApplications) : 0;

    return {
      hiredCount,
      jobPostings,
      totalApplications,
      totalCost,
      costPerHire,
      costPerApplication,
      averageCostPerPosting,
    };
  }

  async getQualityMetrics(startDate?: Date, endDate?: Date, jobId?: string) {
    const dateFrom = startDate || subDays(new Date(), 365);
    const dateTo = endDate || new Date();

    const [screeningResults, interviews, applications] = await Promise.all([
      prisma.screeningResult.findMany({
        where: {
          ...(jobId ? { jobId } : {}),
          createdAt: { gte: startOfDay(dateFrom), lte: endOfDay(dateTo) },
        },
      }),
      prisma.interview.findMany({
        where: {
          createdAt: { gte: startOfDay(dateFrom), lte: endOfDay(dateTo) },
          feedbackScore: { not: null },
        },
      }),
      prisma.application.findMany({
        where: {
          ...(jobId ? { jobId } : {}),
          appliedAt: { gte: startOfDay(dateFrom), lte: endOfDay(dateTo) },
        },
      }),
    ]);

    const avgScreeningScore =
      screeningResults.length > 0
        ? Number(
            (
              screeningResults.reduce((sum, r) => sum + r.score, 0) /
              screeningResults.length
            ).toFixed(1)
          )
        : 0;

    const avgMatchRate =
      screeningResults.length > 0
        ? Number(
            (
              screeningResults.reduce((sum, r) => sum + (r.matchPercentage || r.score), 0) /
              screeningResults.length
            ).toFixed(1)
          )
        : 0;

    const avgInterviewScore =
      interviews.length > 0
        ? Number(
            (
              interviews.reduce((sum, i) => sum + (i.feedbackScore || 0), 0) /
              interviews.length
            ).toFixed(1)
          )
        : 0;

    const offeredCount = applications.filter((app) => app.status === 'OFFERED').length;
    const hiredCount = applications.filter((app) => app.status === 'HIRED').length;
    const totalOffers = offeredCount + hiredCount;
    const offerAcceptanceRate =
      totalOffers > 0 ? Number(((hiredCount / totalOffers) * 100).toFixed(1)) : 0;

    const strongMatches = screeningResults.filter(
      (r) => r.recommendation === 'STRONG_MATCH'
    ).length;
    const strongMatchPercentage =
      screeningResults.length > 0
        ? Number(((strongMatches / screeningResults.length) * 100).toFixed(1))
        : 0;

    return {
      avgScreeningScore,
      avgMatchRate,
      avgInterviewScore,
      offerAcceptanceRate,
      strongMatchPercentage,
      screened: screeningResults.length,
      interviewed: interviews.length,
      offered: offeredCount,
      hired: hiredCount,
    };
  }

  async getDiversityMetrics(startDate?: Date, endDate?: Date) {
    const dateFrom = startDate || subDays(new Date(), 365);
    const dateTo = endDate || new Date();

    const candidates = await prisma.candidate.findMany({
      where: {
        createdAt: { gte: startOfDay(dateFrom), lte: endOfDay(dateTo) },
      },
      select: { id: true, location: true, experience: true, skills: true },
    });

    const locationStats: Record<string, number> = {};
    const experienceStats: Record<string, number> = {};

    candidates.forEach((candidate) => {
      if (candidate.location) {
        locationStats[candidate.location] = (locationStats[candidate.location] || 0) + 1;
      }
      if (candidate.experience !== null && candidate.experience !== undefined) {
        const expLevel =
          candidate.experience < 2
            ? 'Junior (0-2y)'
            : candidate.experience < 5
              ? 'Mid (2-5y)'
              : candidate.experience < 8
                ? 'Senior (5-8y)'
                : 'Lead (8y+)';
        experienceStats[expLevel] = (experienceStats[expLevel] || 0) + 1;
      }
    });

    return {
      totalCandidates: candidates.length,
      byLocation: locationStats,
      byExperienceLevel: experienceStats,
      geographicDiversity: Object.keys(locationStats).length,
    };
  }

  async getDashboardSummary(
    startDate?: Date,
    endDate?: Date,
    filters: Omit<AnalyticsFilterInput, 'startDate' | 'endDate'> = {}
  ) {
    const filterObj: AnalyticsFilterInput = { startDate, endDate, ...filters };
    const { where, dateFrom, dateTo } = this.buildApplicationWhere(filterObj);

    const jobWhere: any = {};
    if (filters.department) jobWhere.department = filters.department;
    if (filters.company) jobWhere.company = filters.company;
    if (filters.jobId) jobWhere.id = filters.jobId;

    const [
      funnel,
      timeToHire,
      costPerHire,
      quality,
      diversity,
      allJobs,
      allJobsUnfiltered,
      totalCandidates,
      applications,
      interviews,
      screenings,
      onboardingPlans,
      recentApplications,
    ] = await Promise.all([
      this.getFunnelMetrics(dateFrom, dateTo, filters),
      this.getTimeToHireMetrics(dateFrom, dateTo, filters),
      this.getCostPerHireMetrics(),
      this.getQualityMetrics(dateFrom, dateTo, filters.jobId),
      this.getDiversityMetrics(dateFrom, dateTo),
      prisma.job.findMany({
        where: jobWhere,
        select: {
          id: true,
          title: true,
          department: true,
          company: true,
          status: true,
          _count: { select: { applications: true } },
        },
      }),
      prisma.job.findMany({
        select: { id: true, title: true, department: true, company: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.candidate.count(),
      prisma.application.findMany({
        where,
        include: {
          job: { select: { id: true, title: true, department: true } },
        },
      }),
      prisma.interview.findMany({
        where: {
          createdAt: { gte: startOfDay(dateFrom), lte: endOfDay(dateTo) },
          ...(filters.jobId || filters.department || filters.company
            ? {
                application: {
                  ...(filters.jobId ? { jobId: filters.jobId } : {}),
                  ...(filters.department || filters.company
                    ? {
                        job: {
                          ...(filters.department ? { department: filters.department } : {}),
                          ...(filters.company ? { company: filters.company } : {}),
                        },
                      }
                    : {}),
                },
              }
            : {}),
        },
        select: { id: true, status: true, feedbackScore: true },
      }),
      prisma.screeningResult.findMany({
        where: {
          createdAt: { gte: startOfDay(dateFrom), lte: endOfDay(dateTo) },
          ...(filters.jobId ? { jobId: filters.jobId } : {}),
          ...(filters.department || filters.company
            ? {
                job: {
                  ...(filters.department ? { department: filters.department } : {}),
                  ...(filters.company ? { company: filters.company } : {}),
                },
              }
            : {}),
        },
        select: { score: true, matchPercentage: true },
      }),
      prisma.onboardingPlan.findMany({
        select: { id: true, status: true, progress: true },
      }),
      prisma.application.findMany({
        where,
        take: 8,
        orderBy: { appliedAt: 'desc' },
        include: {
          candidate: { select: { id: true, firstName: true, lastName: true, email: true, score: true } },
          job: { select: { id: true, title: true, department: true } },
        },
      }),
    ]);

    const activeJobs = allJobs.filter((j) => j.status === 'OPEN').length;
    const draftJobs = allJobs.filter((j) => j.status === 'DRAFT').length;
    const closedJobs = allJobs.filter((j) => j.status === 'CLOSED' || j.status === 'ARCHIVED').length;

    const statusCounts: Record<string, number> = {
      APPLIED: 0,
      SCREENING: 0,
      SHORTLISTED: 0,
      INTERVIEWING: 0,
      OFFERED: 0,
      HIRED: 0,
      REJECTED: 0,
    };
    applications.forEach((a) => {
      const normalizedStatus = a.status === 'SCREENED' ? 'SCREENING' : a.status;
      statusCounts[normalizedStatus] = (statusCounts[normalizedStatus] || 0) + 1;
    });

    const scheduledInterviews = interviews.filter((i) => i.status === 'SCHEDULED' || i.status === 'RESCHEDULED').length;
    const completedInterviews = interviews.filter((i) => i.status === 'COMPLETED' || i.feedbackScore !== null).length;

    // 2. Applications Over Time
    const timeMap: Record<string, number> = {};
    applications.forEach((a) => {
      const day = a.appliedAt.toISOString().split('T')[0];
      timeMap[day] = (timeMap[day] || 0) + 1;
    });
    const applicationsOverTime = Object.entries(timeMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, applications: count }));

    // 3. Job-Wise Application Distribution
    const jobDistribution = allJobs
      .map((j) => ({
        jobId: j.id,
        title: j.title,
        department: j.department,
        applications: j._count.applications,
      }))
      .sort((a, b) => b.applications - a.applications)
      .slice(0, 10);

    // 4. Application Status Distribution
    const statusDistribution = Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count,
    }));

    // 5. Interview Completion Rate
    const totalInt = interviews.length;
    const interviewStats = {
      total: totalInt,
      scheduled: scheduledInterviews,
      completed: completedInterviews,
      completionRate: totalInt > 0 ? Number(((completedInterviews / totalInt) * 100).toFixed(1)) : 0,
    };

    // 6. Candidate Selection Rate
    const selectedCount = (statusCounts.OFFERED || 0) + (statusCounts.HIRED || 0);
    const rejectedCount = statusCounts.REJECTED || 0;
    const shortlistedCount = statusCounts.SHORTLISTED || 0;
    const selectionStats = {
      shortlisted: shortlistedCount,
      selected: selectedCount,
      rejected: rejectedCount,
      selectionRate:
        applications.length > 0
          ? Number(((selectedCount / applications.length) * 100).toFixed(1))
          : 0,
    };

    // 7. Skill Distribution
    const candidatesSkills = await prisma.candidate.findMany({
      select: { skills: true },
    });
    const skillFreq: Record<string, number> = {};
    candidatesSkills.forEach((c) => {
      parseJsonList(c.skills).forEach((skill) => {
        const key = skill.trim();
        if (key) skillFreq[key] = (skillFreq[key] || 0) + 1;
      });
    });
    const skillDistribution = Object.entries(skillFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([skill, count]) => ({ skill, count }));

    // 8. AI Matching Score Distribution
    const buckets = { '0-39': 0, '40-59': 0, '60-79': 0, '80-100': 0 };
    screenings.forEach((s) => {
      const sc = s.score || 0;
      if (sc < 40) buckets['0-39'] += 1;
      else if (sc < 60) buckets['40-59'] += 1;
      else if (sc < 80) buckets['60-79'] += 1;
      else buckets['80-100'] += 1;
    });
    const scoreDistribution = Object.entries(buckets).map(([range, count]) => ({
      range: `${range}%`,
      count,
    }));

    // 9. Department-Wise Hiring
    const deptMap: Record<string, { jobs: number; applications: number; hired: number }> = {};
    allJobs.forEach((j) => {
      deptMap[j.department] = deptMap[j.department] || { jobs: 0, applications: 0, hired: 0 };
      deptMap[j.department].jobs += 1;
    });
    applications.forEach((a) => {
      const d = a.job?.department || 'Other';
      deptMap[d] = deptMap[d] || { jobs: 0, applications: 0, hired: 0 };
      deptMap[d].applications += 1;
      if (a.status === 'HIRED') deptMap[d].hired += 1;
    });
    const departmentHiring = Object.entries(deptMap).map(([department, vals]) => ({
      department,
      ...vals,
    }));

    // 10. Onboarding Progress
    const onboardStatuses = { NOT_STARTED: 0, IN_PROGRESS: 0, READY: 0, COMPLETED: 0 };
    let totalOnboardProgress = 0;
    onboardingPlans.forEach((p) => {
      onboardStatuses[p.status as keyof typeof onboardStatuses] =
        (onboardStatuses[p.status as keyof typeof onboardStatuses] || 0) + 1;
      totalOnboardProgress += p.progress || 0;
    });
    const onboardingProgress = {
      totalPlans: onboardingPlans.length,
      avgProgress:
        onboardingPlans.length > 0
          ? Math.round(totalOnboardProgress / onboardingPlans.length)
          : 0,
      completed: onboardStatuses.COMPLETED,
      byStatus: Object.entries(onboardStatuses).map(([status, count]) => ({ status, count })),
    };

    const metrics = {
      totalJobs: allJobs.length,
      activeJobs,
      draftJobs,
      closedJobs,
      totalCandidates,
      totalApplications: applications.length,
      shortlistedCandidates: shortlistedCount,
      scheduledInterviews,
      completedInterviews,
      totalInterviews: interviews.length,
      selectedCandidates: selectedCount,
      rejectedCandidates: rejectedCount,
      offersReleased: (statusCounts.OFFERED || 0) + (statusCounts.HIRED || 0),
      candidatesOnboarded: onboardStatuses.COMPLETED,
      screenedCandidates: screenings.length,
      avgScore: quality.avgScreeningScore,
      avgMatchRate: quality.avgMatchRate,
    };

    const filterOptions = {
      departments: Array.from(new Set(allJobsUnfiltered.map((j) => j.department).filter(Boolean))),
      companies: Array.from(new Set(allJobsUnfiltered.map((j) => j.company).filter(Boolean))) as string[],
      jobs: allJobsUnfiltered.map((j) => ({ id: j.id, title: j.title, department: j.department })),
    };

    return {
      period: { startDate: dateFrom, endDate: dateTo },
      metrics,
      pipeline: {
        // Mutually exclusive counts by current Application.status (sum === metrics.totalApplications)
        applications: {
          APPLIED: statusCounts.APPLIED || 0,
          SCREENING: statusCounts.SCREENING || 0,
          SHORTLISTED: shortlistedCount,
          INTERVIEWING: statusCounts.INTERVIEWING || 0,
          OFFERED: statusCounts.OFFERED || 0,
          HIRED: statusCounts.HIRED || 0,
          REJECTED: rejectedCount,
        },
      },
      recentApplications,
      funnel,
      timeToHire,
      costPerHire,
      quality,
      diversity,
      applicationsOverTime,
      jobDistribution,
      statusDistribution,
      interviewStats,
      selectionStats,
      skillDistribution,
      scoreDistribution,
      departmentHiring,
      onboardingProgress,
      filterOptions,
    };
  }

  async getInterviewerAnalytics(interviewerId: string) {
    const interviews = await prisma.interview.findMany({
      where: { interviewerId },
      include: {
        candidate: { select: { firstName: true, lastName: true } },
        application: { include: { job: { select: { title: true, department: true } } } },
      },
      orderBy: { scheduledDate: 'desc' },
    });

    const total = interviews.length;
    const completed = interviews.filter((i) => i.status === 'COMPLETED' || i.feedbackScore !== null).length;
    const scheduled = interviews.filter((i) => i.status === 'SCHEDULED' || i.status === 'RESCHEDULED').length;
    const scored = interviews.filter((i) => i.feedbackScore !== null);
    const avgScore =
      scored.length > 0
        ? Number((scored.reduce((s, i) => s + (i.feedbackScore || 0), 0) / scored.length).toFixed(1))
        : 0;

    return {
      scope: 'INTERVIEWER',
      metrics: {
        totalAssigned: total,
        scheduled,
        completed,
        completionRate: total > 0 ? Number(((completed / total) * 100).toFixed(1)) : 0,
        avgFeedbackScore: avgScore,
      },
      interviewsByStatus: [
        { status: 'SCHEDULED', count: scheduled },
        { status: 'COMPLETED', count: completed },
      ],
      recentInterviews: interviews.slice(0, 10),
    };
  }

  async getCandidateAnalytics(candidateId?: string | null) {
    if (!candidateId) {
      return {
        scope: 'CANDIDATE',
        metrics: {
          totalApplications: 0,
          shortlisted: 0,
          scheduledInterviews: 0,
          offersReceived: 0,
        },
        statusDistribution: [],
      };
    }

    const [applications, interviews, screenings] = await Promise.all([
      prisma.application.findMany({
        where: { candidateId },
        include: { job: { select: { title: true, department: true, company: true } } },
        orderBy: { appliedAt: 'desc' },
      }),
      prisma.interview.findMany({ where: { candidateId } }),
      prisma.screeningResult.findMany({ where: { candidateId } }),
    ]);

    const statusCounts: Record<string, number> = {};
    applications.forEach((a) => {
      statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
    });

    return {
      scope: 'CANDIDATE',
      metrics: {
        totalApplications: applications.length,
        shortlisted: statusCounts.SHORTLISTED || 0,
        scheduledInterviews: interviews.filter((i) => i.status === 'SCHEDULED').length,
        offersReceived: (statusCounts.OFFERED || 0) + (statusCounts.HIRED || 0),
        avgAiMatch:
          screenings.length > 0
            ? Number((screenings.reduce((s, r) => s + r.score, 0) / screenings.length).toFixed(1))
            : 0,
      },
      statusDistribution: Object.entries(statusCounts).map(([status, count]) => ({
        status,
        count,
      })),
    };
  }

  async getPipelineMetrics() {
    const applications = await prisma.application.findMany();
    const byStatus: Record<string, number> = {
      APPLIED: 0,
      SCREENING: 0,
      INTERVIEWING: 0,
      SHORTLISTED: 0,
      OFFERED: 0,
      HIRED: 0,
      REJECTED: 0,
    };
    applications.forEach((app) => {
      byStatus[app.status] = (byStatus[app.status] || 0) + 1;
    });
    return byStatus;
  }

  async getFunnelTimeSeries(days: number = 30) {
    const endDate = new Date();
    const startDate = subDays(endDate, days);

    const applications = await prisma.application.findMany({
      where: {
        appliedAt: { gte: startOfDay(startDate), lte: endOfDay(endDate) },
      },
      include: {
        candidate: { include: { screenings: true } },
        interviews: true,
      },
    });

    const timeSeries: Record<string, { applied: number; screened: number; interviewed: number }> = {};

    applications.forEach((app) => {
      const dateKey = app.appliedAt.toISOString().split('T')[0];
      if (!timeSeries[dateKey]) {
        timeSeries[dateKey] = { applied: 0, screened: 0, interviewed: 0 };
      }
      timeSeries[dateKey].applied += 1;
      if (app.candidate.screenings.length > 0) timeSeries[dateKey].screened += 1;
      if (app.interviews.length > 0) timeSeries[dateKey].interviewed += 1;
    });

    return Object.entries(timeSeries)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, values]) => ({ date, ...values }));
  }
}

export default new AnalyticsService();
