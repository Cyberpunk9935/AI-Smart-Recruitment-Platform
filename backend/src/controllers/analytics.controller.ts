import { Response } from 'express';
import { AuthRequest } from '@middleware/auth';
import analyticsService from '@services/analytics.service';
import { buildCsv, buildExecutivePdfBuffer } from '@utils/export.util';

export class AnalyticsController {
  async getDashboardSummary(req: AuthRequest, res: Response) {
    try {
      const { startDate, endDate, department, jobId, status, company } = req.query;
      const start = startDate ? new Date(startDate as string) : undefined;
      const end = endDate ? new Date(endDate as string) : undefined;

      const summary = await analyticsService.getDashboardSummary(start, end, {
        department: typeof department === 'string' && department !== 'ALL' ? department : undefined,
        jobId: typeof jobId === 'string' && jobId !== 'ALL' ? jobId : undefined,
        status: typeof status === 'string' && status !== 'ALL' ? status : undefined,
        company: typeof company === 'string' && company !== 'ALL' ? company : undefined,
      });
      res.status(200).json({
        success: true,
        data: summary,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch analytics summary',
      });
    }
  }

  async getInterviewerAnalytics(req: AuthRequest, res: Response) {
    try {
      const data = await analyticsService.getInterviewerAnalytics(req.user!.id);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load interviewer analytics',
      });
    }
  }

  async getCandidateAnalytics(req: AuthRequest, res: Response) {
    try {
      const data = await analyticsService.getCandidateAnalytics(req.user?.candidateId);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load candidate analytics',
      });
    }
  }

  async getFunnelMetrics(req: AuthRequest, res: Response) {
    try {
      const { startDate, endDate } = req.query;
      const start = startDate ? new Date(startDate as string) : undefined;
      const end = endDate ? new Date(endDate as string) : undefined;

      const metrics = await analyticsService.getFunnelMetrics(start, end);
      res.status(200).json({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch funnel metrics',
      });
    }
  }

  async getTimeToHireMetrics(req: AuthRequest, res: Response) {
    try {
      const { startDate, endDate } = req.query;
      const start = startDate ? new Date(startDate as string) : undefined;
      const end = endDate ? new Date(endDate as string) : undefined;

      const metrics = await analyticsService.getTimeToHireMetrics(start, end);
      res.status(200).json({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch time-to-hire metrics',
      });
    }
  }

  async getCostPerHireMetrics(req: AuthRequest, res: Response) {
    try {
      const { costPerPosting } = req.query;
      const cost = costPerPosting ? parseInt(costPerPosting as string) : 500;

      const metrics = await analyticsService.getCostPerHireMetrics(cost);
      res.status(200).json({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch cost-per-hire metrics',
      });
    }
  }

  async getQualityMetrics(req: AuthRequest, res: Response) {
    try {
      const { startDate, endDate } = req.query;
      const start = startDate ? new Date(startDate as string) : undefined;
      const end = endDate ? new Date(endDate as string) : undefined;

      const metrics = await analyticsService.getQualityMetrics(start, end);
      res.status(200).json({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch quality metrics',
      });
    }
  }

  async getDiversityMetrics(req: AuthRequest, res: Response) {
    try {
      const { startDate, endDate } = req.query;
      const start = startDate ? new Date(startDate as string) : undefined;
      const end = endDate ? new Date(endDate as string) : undefined;

      const metrics = await analyticsService.getDiversityMetrics(start, end);
      res.status(200).json({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch diversity metrics',
      });
    }
  }

  async getPipelineMetrics(req: AuthRequest, res: Response) {
    try {
      const metrics = await analyticsService.getPipelineMetrics();
      res.status(200).json({
        success: true,
        data: metrics,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch pipeline metrics',
      });
    }
  }

  async getFunnelTimeSeries(req: AuthRequest, res: Response) {
    try {
      const { days } = req.query;
      const dayCount = days ? parseInt(days as string) : 30;

      const timeSeries = await analyticsService.getFunnelTimeSeries(dayCount);
      res.status(200).json({
        success: true,
        data: timeSeries,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch funnel time series',
      });
    }
  }

  async exportAnalytics(req: AuthRequest, res: Response) {
    try {
      const { startDate, endDate, department, jobId, status, company, format = 'csv' } = req.query;
      const start = startDate ? new Date(startDate as string) : undefined;
      const end = endDate ? new Date(endDate as string) : undefined;

      const summary: any = await analyticsService.getDashboardSummary(start, end, {
        department: typeof department === 'string' && department !== 'ALL' ? department : undefined,
        jobId: typeof jobId === 'string' && jobId !== 'ALL' ? jobId : undefined,
        status: typeof status === 'string' && status !== 'ALL' ? status : undefined,
        company: typeof company === 'string' && company !== 'ALL' ? company : undefined,
      });

      const fmt = String(format).toLowerCase();

      if (fmt === 'pdf') {
        const metrics = summary.metrics || {};
        const funnel = summary.funnel || {};
        const rates = funnel.conversionRates || {};
        const quality = summary.quality || {};
        const timeToHire = summary.timeToHire || {};
        const deptRows: any[] = Array.isArray(summary.departmentHiring) ? summary.departmentHiring : [];

        const pdfBuffer = buildExecutivePdfBuffer({
          title: 'AI Smart Recruitment - Executive Analytics Report',
          subtitle: `Period: ${(startDate as string) || 'Last 12 Months'} to ${(endDate as string) || 'Today'}${department && department !== 'ALL' ? ` | Dept: ${department}` : ''}${company && company !== 'ALL' ? ` | Org: ${company}` : ''}`,
          sections: [
            {
              heading: 'Executive KPI Summary',
              lines: [
                `Total Jobs: ${metrics.totalJobs ?? 0} (Active: ${metrics.activeJobs ?? 0}, Draft: ${metrics.draftJobs ?? 0}, Closed: ${metrics.closedJobs ?? 0})`,
                `Candidate Pool: ${metrics.totalCandidates ?? 0} | Total Applications: ${metrics.totalApplications ?? 0}`,
                `Shortlisted: ${metrics.shortlistedCandidates ?? 0} | Offers Released: ${metrics.offersReleased ?? 0}`,
                `Interviews: ${metrics.totalInterviews ?? 0} (Scheduled: ${metrics.scheduledInterviews ?? 0}, Completed: ${metrics.completedInterviews ?? 0})`,
              ],
            },
            {
              heading: 'Recruitment Funnel & Conversion Rates',
              lines: [
                `Applied: ${funnel.applied ?? 0} -> Screened: ${funnel.screened ?? 0} -> Interviewed: ${funnel.interviewed ?? 0} -> Offered: ${funnel.offered ?? 0} -> Hired: ${funnel.hired ?? 0} (Rejected: ${funnel.rejected ?? 0})`,
                `Applied to Screened: ${rates.appliedToScreened ?? 0}% | Screened to Interview: ${rates.screenedToInterview ?? 0}%`,
                `Interview to Offer: ${rates.interviewToOffer ?? 0}% | Offer to Hired: ${rates.offerToHired ?? 0}%`,
              ],
            },
            {
              heading: 'Quality & Time-to-Hire Benchmarks',
              lines: [
                `Avg Screening Score: ${quality.avgScreeningScore ?? 0}% | Avg Interview Score: ${quality.avgInterviewScore ?? 0}/10`,
                `Offer Acceptance Rate: ${quality.offerAcceptanceRate ?? 0}% | Strong AI Matches: ${quality.strongMatchPercentage ?? 0}%`,
                ...Object.entries(timeToHire.byDepartment || {}).map(
                  ([dept, stats]: any) =>
                    `Time-to-Hire (${dept}): avg ${stats.avg ?? 0}d (min ${stats.min ?? 0}d, max ${stats.max ?? 0}d)`
                ),
              ],
            },
            {
              heading: 'Department Hiring Breakdown',
              lines:
                deptRows.length > 0
                  ? deptRows.map(
                      (d) =>
                        `${d.department}: ${d.jobs ?? 0} jobs | ${d.applications ?? 0} applications | ${d.hired ?? 0} hired`
                    )
                  : ['No department activity recorded for the selected filters.'],
            },
          ],
        });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="ai-smart-recruitment-analytics.pdf"'
        );
        return res.send(pdfBuffer);
      }

      if (fmt === 'csv') {
        const csv = this.convertToCSV(summary);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="ai-smart-recruitment-analytics.csv"'
        );
        return res.send(csv);
      }

      res.setHeader('Content-Type', 'application/json');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="ai-smart-recruitment-analytics.json"'
      );
      return res.send(JSON.stringify(summary, null, 2));
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to export analytics',
      });
    }
  }

  private convertToCSV(data: any): string {
    const metrics = data.metrics || {};
    const funnel = data.funnel || {};
    const rates = funnel.conversionRates || {};
    const quality = data.quality || {};
    const deptHiring: any[] = Array.isArray(data.departmentHiring) ? data.departmentHiring : [];

    return buildCsv([
      {
        title: 'EXECUTIVE KPI SUMMARY',
        headers: ['Total Jobs', 'Active Jobs', 'Candidate Pool', 'Applications', 'Interviews', 'Offers Released'],
        rows: [
          [
            metrics.totalJobs ?? 0,
            metrics.activeJobs ?? 0,
            metrics.totalCandidates ?? 0,
            metrics.totalApplications ?? 0,
            metrics.totalInterviews ?? 0,
            metrics.offersReleased ?? 0,
          ],
        ],
      },
      {
        title: 'RECRUITMENT FUNNEL METRICS',
        headers: ['Applied', 'Screened', 'Interviewed', 'Offered', 'Hired', 'Rejected'],
        rows: [
          [
            funnel.applied ?? 0,
            funnel.screened ?? 0,
            funnel.interviewed ?? 0,
            funnel.offered ?? 0,
            funnel.hired ?? 0,
            funnel.rejected ?? 0,
          ],
        ],
      },
      {
        title: 'CONVERSION RATES (%)',
        headers: ['Applied->Screened', 'Screened->Interview', 'Interview->Offer', 'Offer->Hired'],
        rows: [
          [
            rates.appliedToScreened ?? 0,
            rates.screenedToInterview ?? 0,
            rates.interviewToOffer ?? 0,
            rates.offerToHired ?? 0,
          ],
        ],
      },
      {
        title: 'QUALITY METRICS',
        headers: ['Avg Screening Score', 'Avg Interview Score', 'Offer Acceptance Rate (%)', 'Strong Matches (%)'],
        rows: [
          [
            quality.avgScreeningScore ?? 0,
            quality.avgInterviewScore ?? 0,
            quality.offerAcceptanceRate ?? 0,
            quality.strongMatchPercentage ?? 0,
          ],
        ],
      },
      {
        title: 'DEPARTMENT HIRING BREAKDOWN',
        headers: ['Department', 'Jobs', 'Applications', 'Hired'],
        rows: deptHiring.map((d) => [d.department, d.jobs ?? 0, d.applications ?? 0, d.hired ?? 0]),
      },
      {
        title: 'TIME-TO-HIRE (Days)',
        headers: ['Department', 'Average', 'Min', 'Max'],
        rows: Object.entries(data.timeToHire?.byDepartment || {}).map(([dept, stats]: any) => [
          dept,
          stats.avg ?? 0,
          stats.min ?? 0,
          stats.max ?? 0,
        ]),
      },
    ]);
  }
}

export default new AnalyticsController();
