import { ScreeningService } from '../screening.service';
import { JobService } from '../job.service';

describe('AI & Assessment Enhancements', () => {
  describe('ScreeningService.analyzeCandidateAtsFit', () => {
    it('evaluates matched vs missing skills, experience alignment, and resume coaching tips', async () => {
      const mockPrisma: any = {
        candidate: {
          findUnique: jest.fn().mockResolvedValueOnce({
            id: 'cand-ats-1',
            skills: JSON.stringify(['TypeScript', 'React', 'Node.js']),
            experience: 4,
            education: 'B.Tech Computer Science',
            bio: 'Full stack engineer building SaaS web apps',
            resumeText: 'Built scalable TypeScript and React applications deployed with Node.js APIs.',
            skillBadgeTier: 'TIER_B',
          }),
        },
        job: {
          findUnique: jest.fn().mockResolvedValueOnce({
            id: 'job-ats-1',
            title: 'Senior Full Stack Engineer',
            company: 'Acme Cloud',
            department: 'Engineering',
            level: 'SENIOR',
            status: 'OPEN',
            experienceRequired: '5+ years',
            education: "Bachelor's in Computer Science",
            skills: JSON.stringify(['TypeScript', 'React', 'PostgreSQL', 'Docker']),
            preferredSkills: JSON.stringify(['Node.js', 'Redis']),
            requirements: JSON.stringify([]),
          }),
        },
      };

      const service = new ScreeningService(mockPrisma);
      const report = await service.analyzeCandidateAtsFit('cand-ats-1', 'job-ats-1');

      expect(report.fitScore).toBeGreaterThan(40);
      expect(report.fitScore).toBeLessThan(95);
      expect(report.matchedRequiredSkills).toEqual(expect.arrayContaining(['TypeScript', 'React']));
      expect(report.missingRequiredSkills).toEqual(expect.arrayContaining(['PostgreSQL', 'Docker']));
      expect(report.matchedPreferredSkills).toEqual(['Node.js']);
      expect(report.missingPreferredSkills).toEqual(['Redis']);
      expect(report.experienceAlignment.status).toBe('BELOW');
      expect(report.gapBridgingTips.some((t) => t.skill === 'PostgreSQL' && t.priority === 'HIGH')).toBe(true);
      expect(report.suggestedSummaryBullet).toContain('Senior Full Stack Engineer');
      expect(report.hasResumeText).toBe(true);
    });
  });

  describe('JobService.generateJobDraftAndSalaryBand', () => {
    it('generates structured JD fields and checks entered salary against market band', async () => {
      const jobService = new JobService();

      const lowBand = await jobService.generateJobDraftAndSalaryBand({
        title: 'Senior Backend Engineer',
        department: 'Engineering',
        level: 'SENIOR',
        workMode: 'REMOTE',
        currency: 'USD',
        currentMinSalary: 70000,
        currentMaxSalary: 85000,
      });

      expect(lowBand.description.length).toBeGreaterThan(40);
      expect(lowBand.skills).toEqual(expect.arrayContaining(['Node.js', 'TypeScript']));
      expect(lowBand.requirements.length).toBeGreaterThanOrEqual(3);
      expect(lowBand.salaryBand.currency).toBe('USD');
      expect(lowBand.salaryBand.salary_min).toBeGreaterThan(120000);
      expect(lowBand.salaryBand.salary_max).toBeGreaterThan(lowBand.salaryBand.salary_min);
      expect(lowBand.salaryBand.currentStatus).toBe('BELOW_MARKET');

      const competitiveInr = await jobService.generateJobDraftAndSalaryBand({
        title: 'ML Engineer',
        department: 'Data & AI',
        level: 'MID',
        currency: 'INR',
        currentMinSalary: 2200000,
        currentMaxSalary: 3100000,
      });

      expect(competitiveInr.salaryBand.currency).toBe('INR');
      expect(competitiveInr.salaryBand.currentStatus).toBe('COMPETITIVE');
    });
  });
});
