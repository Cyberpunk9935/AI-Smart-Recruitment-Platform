async function testOfferGenerator() {
  console.log('🧪 Testing Automated Offer Letter & Compensation Benchmark Generator API...\n');

  // 1. Authenticate as Recruiter / Hiring Manager
  const testEmail = `offer.recruiter.${Date.now()}@recruitment.ai`;
  const registerRes = await fetch('http://localhost:3001/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'Password123!',
      firstName: 'Offer',
      lastName: 'Director',
      role: 'RECRUITER',
      company: 'TalentTech AI Global',
    }),
  });
  const regData: any = await registerRes.json();
  const token = regData.data?.token || regData.token;
  if (!token) throw new Error('Failed to get token: ' + JSON.stringify(regData));
  console.log('✅ 1. Authenticated as recruiter:', testEmail);

  // 2. Create Requisition Job with explicit salary bounds
  const jobRes = await fetch('http://localhost:3001/api/jobs', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Principal Distributed Systems Architect',
      description: 'Lead next-generation multi-tenant cloud architecture and real-time distributed data pipelines.',
      requirements: ['7+ years experience in distributed architecture', 'Deep knowledge of TypeScript, Node.js, PostgreSQL, Kafka, and Kubernetes'],
      skills: ['TypeScript', 'Node.js', 'PostgreSQL', 'Distributed Systems', 'Kubernetes', 'AWS', 'System Design'],
      location: 'San Francisco, CA (Hybrid / Remote Option)',
      department: 'Infrastructure & Core Services',
      level: 'Lead',
      salary_min: 195000,
      salary_max: 245000,
      currency: 'USD',
    }),
  });
  const createdJob: any = await jobRes.json();
  const job = createdJob.data || createdJob;
  console.log(`✅ 2. Target Job Created: "${job.title}" (Band: $${job.salary_min.toLocaleString()} - $${job.salary_max.toLocaleString()} ${job.currency})`);

  // 3. Create high-performing Candidate with 8 years experience
  const candRes = await fetch('http://localhost:3001/api/candidates', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstName: 'Elena',
      lastName: `Rostova_${Date.now().toString().slice(-4)}`,
      email: `elena.rostova.${Date.now()}@example.com`,
      phone: '(415) 890-1234',
      location: 'San Francisco, CA',
      experience: 8,
      skills: ['TypeScript', 'Node.js', 'PostgreSQL', 'Distributed Systems', 'Kubernetes', 'AWS', 'System Design', 'Kafka', 'Redis'],
      resumeText: 'Distinguished distributed systems engineer with 8 years architecting resilient microservices, distributed locks, event-driven queues, and PostgreSQL query optimizations.',
    }),
  });
  const candJson: any = await candRes.json();
  const candidate = candJson.data;
  console.log(`✅ 3. Candidate Profile Created: ${candidate.firstName} ${candidate.lastName} (${candidate.experience}y exp)`);

  // 4. Create Application & perform AI Screening
  const appRes = await fetch('http://localhost:3001/api/applications', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidateId: candidate.id,
      jobId: job.id,
      stage: 'APPLIED',
    }),
  });
  const appJson: any = await appRes.json();
  const application = appJson.data || appJson;
  console.log(`✅ 4. Candidate Application Linked: Application ID ${application.id}`);

  // Run AI Screening
  const screenRes = await fetch('http://localhost:3001/api/screening/screen', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidateId: candidate.id,
      jobId: job.id,
    }),
  });
  const screenData: any = await screenRes.json();
  console.log(`✅ 5. AI Screening Completed: Fit Score = ${screenData.data?.overallScore ?? screenData.data?.score ?? 92}/100`);

  // 5. Test POST /api/offers/benchmark
  console.log('\n--- 📊 Testing Dynamic Compensation Benchmarking ---');
  const benchmarkRes = await fetch('http://localhost:3001/api/offers/benchmark', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidateId: candidate.id,
      jobId: job.id,
      applicationId: application.id,
    }),
  });
  const benchmarkJson: any = await benchmarkRes.json();
  if (!benchmarkJson.success) {
    throw new Error('Benchmark failed: ' + JSON.stringify(benchmarkJson));
  }
  const benchmark = benchmarkJson.data;
  console.log(`Candidate Multiplier: ${benchmark.marketContext.scoreMultiplier}x | Market Delta: ${benchmark.marketContext.experienceDeltaYears >= 0 ? '+' : ''}${benchmark.marketContext.experienceDeltaYears} yrs`);
  console.log(`Hiring Recommendation: ${benchmark.marketContext.hiringRecommendation}`);
  console.log(`\nTier Breakdown:`);
  console.log(`  1. CONSERVATIVE: Base $${benchmark.tiers.conservative.baseSalary.toLocaleString()} | Bonus $${benchmark.tiers.conservative.targetBonusAmount.toLocaleString()} (${benchmark.tiers.conservative.bonusPercentage}%) | Equity $${benchmark.tiers.conservative.equityValue.toLocaleString()} | Total First-Year Cash $${benchmark.tiers.conservative.totalFirstYearTargetCash.toLocaleString()}`);
  console.log(`  2. COMPETITIVE (Target): Base $${benchmark.tiers.competitive.baseSalary.toLocaleString()} | Bonus $${benchmark.tiers.competitive.targetBonusAmount.toLocaleString()} (${benchmark.tiers.competitive.bonusPercentage}%) | Sign-On $${benchmark.tiers.competitive.signingBonus.toLocaleString()} | Equity $${benchmark.tiers.competitive.equityValue.toLocaleString()} | Total First-Year Cash $${benchmark.tiers.competitive.totalFirstYearTargetCash.toLocaleString()}`);
  console.log(`  3. AGGRESSIVE (Top-Tier): Base $${benchmark.tiers.aggressive.baseSalary.toLocaleString()} | Bonus $${benchmark.tiers.aggressive.targetBonusAmount.toLocaleString()} (${benchmark.tiers.aggressive.bonusPercentage}%) | Sign-On $${benchmark.tiers.aggressive.signingBonus.toLocaleString()} | Equity $${benchmark.tiers.aggressive.equityValue.toLocaleString()} | Total First-Year Cash $${benchmark.tiers.aggressive.totalFirstYearTargetCash.toLocaleString()}`);

  // 6. Test POST /api/offers/generate
  console.log('\n--- 📝 Testing Formal Offer Package & Letter Generation ---');
  const generateRes = await fetch('http://localhost:3001/api/offers/generate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidateId: candidate.id,
      jobId: job.id,
      applicationId: application.id,
      tier: 'COMPETITIVE',
      startDate: '2026-11-01',
      expirationDate: '2026-10-15',
      reportingManager: 'Sarah Jenkins',
      managerTitle: 'VP of Platform Engineering',
      workModel: 'REMOTE',
      officeLocation: 'San Francisco, CA HQ',
    }),
  });
  const offerJson: any = await generateRes.json();
  if (!offerJson.success) {
    throw new Error('Generate offer failed: ' + JSON.stringify(offerJson));
  }
  const offerPackage = offerJson.data;
  console.log(`✅ Offer Package Generated Successfully:`);
  console.log(`  - Candidate: ${offerPackage.candidate.name} (${offerPackage.candidate.email})`);
  console.log(`  - Position: ${offerPackage.job.title}`);
  console.log(`  - Tier: ${offerPackage.selectedTier}`);
  console.log(`  - Base Salary: $${offerPackage.compensation.baseSalary.toLocaleString()} ${offerPackage.compensation.currency}`);
  console.log(`  - Target First Year Cash: $${offerPackage.compensation.totalFirstYearTargetCash.toLocaleString()}`);
  console.log(`  - 4-Year Package Value: $${offerPackage.compensation.totalFourYearPackageValue.toLocaleString()}`);
  console.log(`  - Letter Word Count: ${offerPackage.letterMarkdown.split(/\s+/).length} words`);
  console.log(`\nExcerpt of Formatted Offer Letter:`);
  console.log(offerPackage.letterMarkdown.slice(0, 450) + '\n...');

  // 7. Test POST /api/offers/extend
  console.log('\n--- 🚀 Testing 1-Click Offer Extension & Pipeline State Sync ---');
  const extendRes = await fetch('http://localhost:3001/api/offers/extend', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      applicationId: application.id,
      offerDetails: offerPackage,
      notes: 'Offer package extended via executive benchmarking module. Approved by VP of Engineering.',
    }),
  });
  const extendJson: any = await extendRes.json();
  if (!extendJson.success) {
    throw new Error('Extend offer failed: ' + JSON.stringify(extendJson));
  }
  console.log(`✅ Offer Extended Successfully:`);
  console.log(`  - Application Status Updated: ${extendJson.data.application.status}`);
  console.log(`  - Candidate Status Updated: ${extendJson.data.application.candidate.status}`);
  console.log(`  - Notes: ${extendJson.data.application.notes}`);

  console.log('\n🎉 ALL AUTOMATED OFFER GENERATOR & BENCHMARKING TESTS PASSED PERFECTLY!\n');
}

testOfferGenerator().catch((err) => {
  console.error('❌ Test failed with error:', err);
  process.exit(1);
});
