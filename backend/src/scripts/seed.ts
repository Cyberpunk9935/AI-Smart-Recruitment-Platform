import bcrypt from 'bcryptjs';
import prisma from '@config/prisma';

interface SeedOptions {
  jobCount?: number;
  candidateCount?: number;
  applicationCount?: number;
  interviewCount?: number;
  screeningCount?: number;
}

const FIRST_NAMES = [
  'Alex', 'Jordan', 'Taylor', 'Morgan', 'Sam', 'Chris', 'Pat', 'Casey',
  'Riley', 'Avery', 'Jamie', 'Cameron', 'Dakota', 'Reese', 'Kendall',
  'Logan', 'Skyler', 'Jesse', 'Drew', 'Harper', 'Maya', 'Elena', 'David'
];

const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis',
  'Garcia', 'Rodriguez', 'Wilson', 'Martinez', 'Anderson', 'Taylor',
  'Thomas', 'Hernandez', 'Moore', 'Martin', 'Jackson', 'Thompson', 'White'
];

const CITIES = [
  'San Francisco, CA', 'New York, NY', 'Austin, TX', 'Seattle, WA',
  'Chicago, IL', 'Boston, MA', 'Denver, CO', 'Toronto, ON', 'London, UK', 'Remote'
];

const SAMPLE_NOTES = [
  'Candidate demonstrated exceptional problem solving during system architecture review.',
  'Strong communication skills and great cultural alignment with our values.',
  'Extensive experience with high-throughput cloud infrastructure and microservices.',
  'Very collaborative mindset and proactive leadership qualities observed.',
  'Impressive portfolio showcasing user-centric product design and clean code.'
];

const SAMPLE_PARAGRAPHS = [
  'We are looking for an exceptional talent to join our fast-growing team. In this role, you will collaborate across functional boundaries, architect scalable systems, and mentor junior teammates while delivering high-impact features to millions of active users.',
  'The candidate has a verified track record in modern full-stack development, distributed caching, and automated testing pipelines. Recommending immediate advancement to final stage stakeholder review.'
];

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomPastDate(days = 365): Date {
  return new Date(Date.now() - Math.floor(Math.random() * days * 24 * 60 * 60 * 1000));
}

function randomFutureDate(days = 365): Date {
  return new Date(Date.now() + Math.floor(Math.random() * days * 24 * 60 * 60 * 1000));
}

class DataSeeder {
  private readonly DEPARTMENTS = [
    'Engineering',
    'Product',
    'Design',
    'Sales',
    'Marketing',
    'Operations',
  ];
  private readonly LEVELS = ['Junior', 'Mid', 'Senior', 'Lead', 'Executive'];
  private readonly SKILLS = [
    'TypeScript',
    'React',
    'Node.js',
    'PostgreSQL',
    'Python',
    'AWS',
    'Docker',
    'Kubernetes',
    'GraphQL',
    'REST API',
    'Product Strategy',
    'UX Design',
    'Figma',
    'Sales',
    'Communication',
    'Leadership',
  ];

  async seed(options: SeedOptions = {}) {
    const {
      jobCount = 10,
      candidateCount = 50,
      applicationCount = 100,
      interviewCount = 30,
      screeningCount = 60,
    } = options;

    console.log('🌱 Starting data seeding...\n');

    try {
      // Create admin user
      const adminUser = await this.seedUser();
      console.log('✅ Admin user created');

      // Create jobs
      const jobs = await this.seedJobs(jobCount, adminUser.id);
      console.log(`✅ ${jobCount} jobs created`);

      // Create candidates
      const candidates = await this.seedCandidates(candidateCount, adminUser.id);
      console.log(`✅ ${candidateCount} candidates created`);

      // Create applications
      const applications = await this.seedApplications(
        applicationCount,
        jobs,
        candidates
      );
      console.log(`✅ ${applicationCount} applications created`);

      // Create screening results
      await this.seedScreeningResults(screeningCount, candidates, jobs);
      console.log(`✅ ${screeningCount} screening results created`);

      // Create interviews
      await this.seedInterviews(interviewCount, applications, adminUser.id);
      console.log(`✅ ${interviewCount} interviews created`);

      // Update application statuses based on interviews
      await this.updateApplicationStatuses(applications);
      console.log('✅ Application statuses updated\n');

      console.log('🎉 Data seeding completed successfully!');
      console.log(`
📊 Summary:
  - Jobs: ${jobCount}
  - Candidates: ${candidateCount}
  - Applications: ${applicationCount}
  - Screenings: ${screeningCount}
  - Interviews: ${interviewCount}

🚀 Navigate to http://localhost:3000/analytics to view the dashboard!
      `);
    } catch (error) {
      console.error('❌ Seeding failed:', error);
      throw error;
    }
  }

  private async seedUser() {
    const hashedPassword = await bcrypt.hash('demo123', 10);
    return prisma.user.upsert({
      where: { email: 'demo@recruiter.ai' },
      update: {
        password: hashedPassword,
      },
      create: {
        email: 'demo@recruiter.ai',
        password: hashedPassword,
        firstName: 'Demo',
        lastName: 'Recruiter',
        role: 'RECRUITER',
        company: 'AI Smart Recruitment',
        isActive: true,
      },
    });
  }

  private async seedJobs(count: number, createdBy: string) {
    const jobs = [];
    for (let i = 0; i < count; i++) {
      const dept = this.DEPARTMENTS[Math.floor(Math.random() * this.DEPARTMENTS.length)];
      const level = this.LEVELS[Math.floor(Math.random() * this.LEVELS.length)];

      const job = await prisma.job.create({
        data: {
          title: `${level} ${this.getJobTitleForDept(dept)}`,
          description: randomElement(SAMPLE_PARAGRAPHS),
          requirements: JSON.stringify(
            this.SKILLS.sort(() => Math.random() - 0.5).slice(0, 5)
          ),
          skills: JSON.stringify(
            this.SKILLS.sort(() => Math.random() - 0.5).slice(0, 4)
          ),
          location: randomElement(CITIES),
          department: dept,
          level,
          salary_min: this.getSalaryMinForLevel(level),
          salary_max: this.getSalaryMaxForLevel(level),
          currency: 'USD',
          status: Math.random() > 0.3 ? 'OPEN' : 'CLOSED',
          createdBy,
          postedDate: randomPastDate(300),
          closingDate: randomFutureDate(180),
        },
      });
      jobs.push(job);
    }
    return jobs;
  }

  private async seedCandidates(count: number, createdBy: string) {
    const candidates = [];
    for (let i = 0; i < count; i++) {
      const firstName = randomElement(FIRST_NAMES);
      const lastName = randomElement(LAST_NAMES);
      const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${Math.floor(Math.random() * 900 + 100)}@example.com`;

      const candidate = await prisma.candidate.create({
        data: {
          firstName,
          lastName,
          email,
          phone: `+1 (${Math.floor(Math.random() * 800 + 200)}) ${Math.floor(Math.random() * 899 + 100)}-${Math.floor(Math.random() * 8999 + 1000)}`,
          location: randomElement(CITIES),
          linkedIn: `https://linkedin.com/in/${firstName.toLowerCase()}-${lastName.toLowerCase()}`,
          portfolio: Math.random() > 0.5 ? `https://${firstName.toLowerCase()}builds.dev` : null,
          skills: JSON.stringify(
            this.SKILLS.sort(() => Math.random() - 0.5).slice(0, 5)
          ),
          experience: Math.floor(Math.random() * 15) + 1,
          score: Math.floor(Math.random() * 40) + 60,
          status: this.getRandomStatus(),
          notes: randomElement(SAMPLE_NOTES),
          createdBy,
          createdAt: randomPastDate(300),
        },
      });
      candidates.push(candidate);
    }
    return candidates;
  }

  private async seedApplications(count: number, jobs: any[], candidates: any[]) {
    const applications = [];
    for (let i = 0; i < count; i++) {
      const job = jobs[Math.floor(Math.random() * jobs.length)];
      const candidate = candidates[Math.floor(Math.random() * candidates.length)];

      try {
        const application = await prisma.application.create({
          data: {
            candidateId: candidate.id,
            jobId: job.id,
            status: this.getRandomApplicationStatus(),
            appliedAt: randomPastDate(200),
            updatedAt: randomPastDate(30),
            notes: randomElement(SAMPLE_NOTES),
          },
        });
        applications.push(application);
      } catch (error) {
        // Skip duplicate unique constraints
        continue;
      }
    }
    return applications;
  }

  private async seedScreeningResults(count: number, candidates: any[], jobs: any[]) {
    for (let i = 0; i < count; i++) {
      const candidate = candidates[Math.floor(Math.random() * candidates.length)];
      const job = jobs[Math.floor(Math.random() * jobs.length)];

      try {
        const score = Math.floor(Math.random() * 40) + 60;
        await prisma.screeningResult.create({
          data: {
            candidateId: candidate.id,
            jobId: job.id,
            score,
            matchPercentage: Math.floor(Math.random() * 40) + 60,
            skillsMatched: JSON.stringify(
              this.SKILLS.sort(() => Math.random() - 0.5).slice(0, 3)
            ),
            skillsMissing: JSON.stringify(
              this.SKILLS.sort(() => Math.random() - 0.5).slice(0, 2)
            ),
            analysis: randomElement(SAMPLE_PARAGRAPHS),
            recommendation: this.getRecommendation(score),
            createdAt: randomPastDate(200),
          },
        });
      } catch (error) {
        // Skip duplicate unique constraints
        continue;
      }
    }
  }

  private async seedInterviews(count: number, applications: any[], interviewerId: string) {
    for (let i = 0; i < count; i++) {
      const application = applications[Math.floor(Math.random() * applications.length)];

      const interview = await prisma.interview.create({
        data: {
          candidateId: application.candidateId,
          applicationId: application.id,
          interviewerId,
          type: ['PHONE_SCREEN', 'TECHNICAL', 'BEHAVIORAL', 'FINAL'][
            Math.floor(Math.random() * 4)
          ],
          scheduledDate: randomFutureDate(60),
          duration: Math.floor(Math.random() * 60) + 30,
          meetingLink: `https://zoom.us/j/${Math.floor(Math.random() * 9000000000) + 1000000000}`,
          feedbackScore: Math.floor(Math.random() * 6) + 5,
          feedbackNotes: randomElement(SAMPLE_PARAGRAPHS),
          status: this.getRandomInterviewStatus(),
          createdAt: randomPastDate(120),
        },
      });

      // Update application status if interview is completed
      if (interview.status === 'COMPLETED' && Math.random() > 0.3) {
        await prisma.application.update({
          where: { id: application.id },
          data: {
            status: Math.random() > 0.5 ? 'OFFERED' : 'REJECTED',
          },
        });
      }
    }
  }

  private async updateApplicationStatuses(applications: any[]) {
    for (const application of applications) {
      const interviews = await prisma.interview.count({
        where: { applicationId: application.id },
      });

      if (interviews > 0 && Math.random() > 0.5) {
        const newStatus = ['INTERVIEWING', 'OFFERED', 'HIRED', 'REJECTED'][
          Math.floor(Math.random() * 4)
        ];
        await prisma.application.update({
          where: { id: application.id },
          data: { status: newStatus },
        });
      }
    }
  }

  private getJobTitleForDept(dept: string): string {
    const titles: Record<string, string[]> = {
      Engineering: ['Software Engineer', 'DevOps Engineer', 'Full Stack Developer'],
      Product: ['Product Manager', 'Product Designer', 'Product Analyst'],
      Design: ['UX Designer', 'UI Designer', 'Design Lead'],
      Sales: ['Sales Executive', 'Account Manager', 'Sales Development Rep'],
      Marketing: ['Marketing Manager', 'Content Strategist', 'Growth Marketer'],
      Operations: ['Operations Manager', 'People Operations', 'Finance Analyst'],
    };
    return titles[dept][Math.floor(Math.random() * titles[dept].length)];
  }

  private getSalaryMinForLevel(level: string): number {
    const mins: Record<string, number> = {
      Junior: 60000,
      Mid: 90000,
      Senior: 120000,
      Lead: 150000,
      Executive: 200000,
    };
    return mins[level];
  }

  private getSalaryMaxForLevel(level: string): number {
    const maxs: Record<string, number> = {
      Junior: 85000,
      Mid: 130000,
      Senior: 170000,
      Lead: 200000,
      Executive: 300000,
    };
    return maxs[level];
  }

  private getRandomStatus(): string {
    const statuses = ['NEW', 'SCREENING', 'INTERVIEWING', 'SHORTLISTED', 'OFFERED', 'HIRED', 'REJECTED'];
    return statuses[Math.floor(Math.random() * statuses.length)];
  }

  private getRandomApplicationStatus(): string {
    const statuses = [
      'APPLIED',
      'SCREENING',
      'INTERVIEWING',
      'SHORTLISTED',
      'OFFERED',
      'HIRED',
      'REJECTED',
    ];
    return statuses[Math.floor(Math.random() * statuses.length)];
  }

  private getRandomInterviewStatus(): string {
    const statuses = ['SCHEDULED', 'COMPLETED', 'RESCHEDULED', 'CANCELLED'];
    return statuses[Math.floor(Math.random() * statuses.length)];
  }

  private getRecommendation(score: number): string {
    if (score >= 80) return 'STRONG_MATCH';
    if (score >= 60) return 'MATCH';
    if (score >= 40) return 'WEAK_MATCH';
    return 'NO_MATCH';
  }
}

// Run seeding
const seeder = new DataSeeder();
seeder
  .seed({
    jobCount: 15,
    candidateCount: 80,
    applicationCount: 150,
    interviewCount: 45,
    screeningCount: 100,
  })
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

export default seeder;
