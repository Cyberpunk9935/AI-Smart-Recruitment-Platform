import { OfferService } from '../offer.service';

describe('OfferService', () => {
  let offerService: OfferService;
  let mockPrisma: any;
  let mockEmailService: any;

  const mockCandidate = {
    id: 'cand-123',
    firstName: 'Sarah',
    lastName: 'Connor',
    email: 'sarah.connor@example.com',
    phone: '+1-555-0199',
    currentTitle: 'Senior Software Engineer',
    currentCompany: 'Cyberdyne Systems',
    experienceYears: 6,
    score: 88,
    status: 'INTERVIEWING',
    screenings: [
      {
        id: 'screen-1',
        overallScore: 88,
        recommendation: 'STRONG_HIRE',
        createdAt: new Date(),
      },
    ],
    interviews: [
      {
        id: 'int-1',
        rating: 4.5,
        status: 'COMPLETED',
        feedback: 'Exceptional architectural depth and culture fit.',
        createdAt: new Date(),
      },
    ],
  };

  const mockJob = {
    id: 'job-101',
    title: 'Lead Distributed Systems Engineer',
    department: 'Platform Engineering',
    level: 'SENIOR',
    salary_min: 160000,
    salary_max: 200000,
    currency: 'USD',
    location: 'San Francisco, CA',
  };

  const mockApplication = {
    id: 'app-555',
    candidateId: 'cand-123',
    jobId: 'job-101',
    status: 'INTERVIEWING',
    currentStage: 'INTERVIEW',
    notes: 'Strong candidate recommendation from technical panel.',
    candidate: mockCandidate,
    job: mockJob,
  };

  beforeEach(() => {
    mockPrisma = {
      candidate: {
        findUnique: jest.fn().mockImplementation(({ where }) => {
          if (where.id === mockCandidate.id) {
            return Promise.resolve({ ...mockCandidate });
          }
          return Promise.resolve(null);
        }),
        update: jest.fn().mockImplementation(({ where, data }) => {
          return Promise.resolve({ ...mockCandidate, ...data });
        }),
      },
      job: {
        findUnique: jest.fn().mockImplementation(({ where }) => {
          if (where.id === mockJob.id) {
            return Promise.resolve({ ...mockJob });
          }
          return Promise.resolve(null);
        }),
      },
      application: {
        findUnique: jest.fn().mockImplementation(({ where }) => {
          if (where.id === mockApplication.id) {
            return Promise.resolve({ ...mockApplication });
          }
          return Promise.resolve(null);
        }),
        findFirst: jest.fn().mockImplementation(({ where }) => {
          if (where.candidateId === mockCandidate.id) {
            return Promise.resolve({ ...mockApplication });
          }
          return Promise.resolve(null);
        }),
        update: jest.fn().mockImplementation(({ where, data }) => {
          return Promise.resolve({ ...mockApplication, ...data });
        }),
      },
    };

    mockEmailService = {
      sendOfferDispatch: jest.fn().mockResolvedValue({ success: true, messageId: 'msg-123' }),
    };

    offerService = new OfferService(mockPrisma, mockEmailService);
  });

  describe('calculateCompensationBenchmark', () => {
    it('should compute accurate market benchmark and 3-tier compensation packages', async () => {
      const benchmark = await offerService.calculateCompensationBenchmark({
        candidateId: 'cand-123',
        jobId: 'job-101',
      });

      expect(benchmark).toBeDefined();
      expect(benchmark.candidate.id).toBe('cand-123');
      expect(benchmark.job.id).toBe('job-101');
      expect(benchmark.job.salary_min).toBe(160000);
      expect(benchmark.job.salary_max).toBe(200000);

      // Verify 3 tiers exist with ascending monetary values
      expect(benchmark.tiers.conservative.baseSalary).toBeLessThan(benchmark.tiers.competitive.baseSalary);
      expect(benchmark.tiers.competitive.baseSalary).toBeLessThan(benchmark.tiers.aggressive.baseSalary);

      expect(benchmark.tiers.conservative.signingBonus).toBeDefined();
      expect(benchmark.tiers.competitive.signingBonus).toBeGreaterThanOrEqual(benchmark.tiers.conservative.signingBonus);
      expect(benchmark.tiers.aggressive.equityValue).toBeGreaterThan(benchmark.tiers.conservative.equityValue);
    });

    it('should throw error when candidate is not found', async () => {
      await expect(
        offerService.calculateCompensationBenchmark({
          candidateId: 'non-existent',
          jobId: 'job-101',
        })
      ).rejects.toThrow('Candidate with ID non-existent not found');
    });

    it('should throw error when job is not found', async () => {
      await expect(
        offerService.calculateCompensationBenchmark({
          candidateId: 'cand-123',
          jobId: 'non-existent',
        })
      ).rejects.toThrow('Job with ID non-existent not found');
    });
  });

  describe('generateOfferLetter', () => {
    it('should generate a formal markdown offer letter and total rewards breakdown', async () => {
      const offerPackage = await offerService.generateOfferLetter({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'COMPETITIVE',
        workModel: 'REMOTE',
        reportingManager: 'Dr. Miles Dyson',
        managerTitle: 'VP of Engineering',
      });

      expect(offerPackage).toBeDefined();
      expect(offerPackage.candidate.name).toBe('Sarah Connor');
      expect(offerPackage.job.title).toBe('Lead Distributed Systems Engineer');
      expect(offerPackage.reportingManager).toBe('Dr. Miles Dyson');
      expect(offerPackage.workModel).toBe('REMOTE');
      expect(offerPackage.letterMarkdown).toContain('# Formal Offer of Employment');
      expect(offerPackage.letterMarkdown).toContain('Sarah Connor');
      expect(offerPackage.letterMarkdown).toContain('VP of Engineering');
      expect(offerPackage.letterMarkdown).toContain('Remote');
      expect(offerPackage.compensation.baseSalary).toBeGreaterThan(0);
      expect(offerPackage.compensation.totalFirstYearTargetCash).toBeGreaterThan(offerPackage.compensation.baseSalary);
    });

    it('should support custom compensation overrides in offer generation', async () => {
      const offerPackage = await offerService.generateOfferLetter({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'CUSTOM',
        customCompensation: {
          baseSalary: 215000,
          signingBonus: 35000,
          bonusPercentage: 20,
          equityValue: 120000,
          equitySharesOrUnits: '15,000 RSUs',
          equityVestingSchedule: '4-year standard schedule with 1-year cliff',
        },
        workModel: 'HYBRID',
      });

      expect(offerPackage.compensation.baseSalary).toBe(215000);
      expect(offerPackage.compensation.signingBonus).toBe(35000);
      expect(offerPackage.compensation.bonusPercentage).toBe(20);
      expect(offerPackage.compensation.equityValue).toBe(120000);
      expect(offerPackage.compensation.totalFirstYearTargetCash).toBe(215000 + 43000 + 35000); // base + 20% bonus + signing
    });
  });

  describe('extendOffer and Portal Token Flow', () => {
    it('should extend offer, generate secure portal token, and update application stage to OFFERED', async () => {
      const offerPackage = await offerService.generateOfferLetter({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'COMPETITIVE',
        workModel: 'HYBRID',
      });

      const result = await offerService.extendOffer({
        applicationId: 'app-555',
        offerDetails: offerPackage,
        notes: 'Extended competitive offer package approved by VP of Eng.',
        sendEmail: true,
        recruiterName: 'John Connor',
      });

      expect(result.success).toBe(true);
      expect(result.portalToken).toBeDefined();
      expect(result.portalUrl).toContain(`/offers/${result.portalToken}`);
      expect(mockPrisma.application.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'app-555' },
          data: expect.objectContaining({
            status: 'OFFERED',
          }),
        })
      );
      expect(mockEmailService.sendOfferDispatch).toHaveBeenCalled();

      // Retrieve via token
      const portalData = await offerService.getOfferByToken(result.portalToken);
      expect(portalData).toBeDefined();
      expect(portalData.candidateName).toBe('Sarah Connor');
      expect(portalData.status).toBe('PENDING');
    });

    it('should process candidate acceptance with digital signature', async () => {
      const offerPackage = await offerService.generateOfferLetter({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'COMPETITIVE',
        workModel: 'HYBRID',
      });

      const extended = await offerService.extendOffer({
        applicationId: 'app-555',
        offerDetails: offerPackage,
        sendEmail: false,
      });

      const response = await offerService.processOfferResponse(extended.portalToken, {
        action: 'ACCEPT',
        candidateName: 'Sarah Connor',
        signatureDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        feedback: 'Thrilled to join the platform engineering team!',
      });

      expect(response.success).toBe(true);
      expect(response.action).toBe('ACCEPT');
      expect(mockPrisma.candidate.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'cand-123' },
          data: expect.objectContaining({
            status: 'HIRED',
          }),
        })
      );
    });

    it('should process candidate decline with feedback', async () => {
      const offerPackage = await offerService.generateOfferLetter({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'COMPETITIVE',
        workModel: 'HYBRID',
      });

      const extended = await offerService.extendOffer({
        applicationId: 'app-555',
        offerDetails: offerPackage,
        sendEmail: false,
      });

      const response = await offerService.processOfferResponse(extended.portalToken, {
        action: 'DECLINE',
        candidateName: 'Sarah Connor',
        feedback: 'Accepted competing offer with higher equity upside.',
      });

      expect(response.success).toBe(true);
      expect(response.action).toBe('DECLINE');
      expect(mockPrisma.candidate.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'cand-123' },
          data: expect.objectContaining({
            status: 'REJECTED',
          }),
        })
      );
    });

    it('should reject generateOfferLetter and extendOffer if candidate has not been evaluated with an interview score', async () => {
      mockPrisma.interview = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(
        offerService.generateOfferLetter({
          candidateId: 'cand-123',
          jobId: 'job-101',
          tier: 'COMPETITIVE',
        })
      ).rejects.toThrow(/not been evaluated by an Interviewer/i);

      await expect(
        offerService.extendOffer({
          applicationId: 'app-555',
          offerDetails: {
            compensation: {
              currency: 'USD',
              baseSalary: 160000,
              bonusPercentage: 10,
              signingBonus: 15000,
              equitySharesOrUnits: '1,000',
              equityValue: 25000,
            },
            startDate: '2026-12-20',
            expirationDate: '2026-12-30',
          } as any,
        })
      ).rejects.toThrow(/not been evaluated by an Interviewer/i);
    });
  });

  describe('analyzeAcceptanceRisk (5-Pillar Predictive Engine)', () => {
    it('should evaluate 5 pillars and calculate overall acceptance probability for competitive tier', async () => {
      const riskReport = await offerService.analyzeAcceptanceRisk({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'COMPETITIVE',
        workModel: 'HYBRID',
      });

      expect(riskReport).toBeDefined();
      expect(riskReport.overallProbability).toBeGreaterThanOrEqual(0);
      expect(riskReport.overallProbability).toBeLessThanOrEqual(100);
      expect(['LOW', 'MODERATE', 'HIGH', 'CRITICAL']).toContain(riskReport.riskLevel);
      expect(riskReport.confidenceScore).toBeGreaterThan(0);

      // Verify all 5 pillars are scored
      expect(riskReport.pillars.baseSalary).toBeDefined();
      expect(riskReport.pillars.baseSalary.weight).toBe(0.4);
      expect(riskReport.pillars.signOn).toBeDefined();
      expect(riskReport.pillars.signOn.weight).toBe(0.15);
      expect(riskReport.pillars.equity).toBeDefined();
      expect(riskReport.pillars.equity.weight).toBe(0.15);
      expect(riskReport.pillars.workModel).toBeDefined();
      expect(riskReport.pillars.workModel.weight).toBe(0.15);
      expect(riskReport.pillars.sentimentFit).toBeDefined();
      expect(riskReport.pillars.sentimentFit.weight).toBe(0.15);

      // Benchmark context
      expect(riskReport.benchmarkContext.marketMidpoint).toBe(180000);
      expect(riskReport.benchmarkContext.offeredBase).toBeGreaterThan(0);
      expect(riskReport.optimizationLevers).toBeInstanceOf(Array);
    });

    it('should return higher probability and LOW risk for aggressive compensation packages', async () => {
      const aggressiveReport = await offerService.analyzeAcceptanceRisk({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'AGGRESSIVE',
        workModel: 'REMOTE',
      });

      const conservativeReport = await offerService.analyzeAcceptanceRisk({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'CONSERVATIVE',
        workModel: 'ON_SITE',
      });

      expect(aggressiveReport.overallProbability).toBeGreaterThan(conservativeReport.overallProbability);
      expect(aggressiveReport.pillars.baseSalary.score).toBeGreaterThan(conservativeReport.pillars.baseSalary.score);
      expect(aggressiveReport.pillars.workModel.score).toBeGreaterThan(conservativeReport.pillars.workModel.score);
    });

    it('should pinpoint counter-offer vulnerabilities and provide dynamic optimization levers', async () => {
      const report = await offerService.analyzeAcceptanceRisk({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'CONSERVATIVE',
        workModel: 'ON_SITE',
      });

      expect(report.counterOfferVulnerabilities.length).toBeGreaterThan(0);
      expect(report.optimizationLevers.length).toBeGreaterThan(0);

      // Check optimization lever structure
      const baseLever = report.optimizationLevers.find((l) => l.actionType === 'INCREASE_BASE');
      if (baseLever) {
        expect(baseLever.expectedAcceptanceLift).toBeGreaterThan(0);
        expect(baseLever.financialImpact).toBeDefined();
        expect(baseLever.title).toBeDefined();
      }

      const remoteLever = report.optimizationLevers.find((l) => l.actionType === 'ENABLE_REMOTE');
      if (remoteLever) {
        expect(remoteLever.expectedAcceptanceLift).toBeGreaterThan(0);
        expect(remoteLever.financialImpact).toBeDefined();
      }
    });

    it('should accurately handle custom compensation package inputs', async () => {
      const customReport = await offerService.analyzeAcceptanceRisk({
        candidateId: 'cand-123',
        jobId: 'job-101',
        tier: 'CUSTOM',
        customCompensation: {
          baseSalary: 210000,
          signingBonus: 40000,
          bonusPercentage: 20,
          equityValue: 150000,
        },
        workModel: 'REMOTE',
      });

      expect(customReport.benchmarkContext.offeredBase).toBe(210000);
      expect(customReport.pillars.baseSalary.score).toBeGreaterThanOrEqual(90);
      expect(customReport.pillars.signOn.score).toBeGreaterThanOrEqual(85);
      expect(customReport.riskLevel).toBe('LOW');
      expect(customReport.strengths.length).toBeGreaterThan(0);
    });
  });
});
