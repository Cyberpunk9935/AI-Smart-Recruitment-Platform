async function testInterviewPlaybook() {
  console.log('🧪 Testing AI Interview Question Generator & Assessment Playbook API...\n');

  // 1. Authenticate as recruiter
  const testEmail = `playbook.recruiter.${Date.now()}@recruitment.ai`;
  const registerRes = await fetch('http://localhost:3001/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'Password123!',
      firstName: 'Playbook',
      lastName: 'Architect',
      role: 'RECRUITER',
      company: 'TalentTech AI',
    }),
  });
  const regData: any = await registerRes.json();
  const token = regData.data?.token || regData.token;
  if (!token) throw new Error('Failed to get token: ' + JSON.stringify(regData));
  console.log('✅ 1. Authenticated as recruiter:', testEmail);

  // 2. Fetch or create Job with distinct technical requirements
  const jobRes = await fetch('http://localhost:3001/api/jobs', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Senior Full Stack & Distributed Systems Engineer',
      description: 'Lead design and implementation of high-throughput distributed microservices using Node.js, TypeScript, Next.js, PostgreSQL, Docker, Kubernetes, and AWS.',
      requirements: ['5+ years software engineering experience', 'Deep expertise in TypeScript, React, Next.js, Node.js', 'Experience with PostgreSQL query optimization and ACID transactions', 'Hands-on experience with Docker, Kubernetes, and AWS cloud infrastructure'],
      skills: ['TypeScript', 'Next.js', 'React', 'Node.js', 'PostgreSQL', 'Docker', 'Kubernetes', 'AWS', 'GraphQL'],
      location: 'Remote / San Francisco',
      department: 'Platform Engineering',
      level: 'Senior',
      salary_min: 170000,
      salary_max: 220000,
      currency: 'USD',
    }),
  });
  const createdJob: any = await jobRes.json();
  const job = createdJob.data || createdJob;
  console.log(`✅ 2. Target Job Created: "${job.title}" (${job.level} / ${job.department})`);

  // 3. Create Candidate with partial skills to trigger GAP PROBE questions
  const candRes = await fetch('http://localhost:3001/api/candidates', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstName: 'Alex',
      lastName: `Mercer_${Date.now().toString().slice(-4)}`,
      email: `alex.mercer.${Date.now()}@example.com`,
      phone: '(555) 345-6789',
      location: 'Austin, TX',
      experience: 6,
      skills: ['TypeScript', 'React', 'Next.js', 'Node.js', 'PostgreSQL'], // Missing Docker, Kubernetes, AWS, GraphQL
      resumeText: 'Experienced full stack engineer with 6 years building modern web applications with React, Next.js, TypeScript, and Node.js. Strong relational database design with PostgreSQL.',
    }),
  });
  const candJson: any = await candRes.json();
  const candidate = candJson.data;
  console.log(`✅ 3. Candidate Created: ${candidate.firstName} ${candidate.lastName} (${candidate.experience} yrs exp)`);
  console.log('   • Skills possessed:', candidate.skills);

  // 4. Create Application & Schedule Interview
  const appRes = await fetch('http://localhost:3001/api/applications', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidateId: candidate.id,
      jobId: job.id,
      stage: 'INTERVIEWING',
    }),
  });
  const appJson: any = await appRes.json();
  const application = appJson.data;
  console.log(`✅ 4. Application Created: ${application.id}`);

  const interviewRes = await fetch('http://localhost:3001/api/interviews', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      applicationId: application.id,
      candidateId: candidate.id,
      type: 'TECHNICAL',
      scheduledDate: new Date(Date.now() + 86400000).toISOString(),
      duration: 60,
      meetingLink: 'https://meet.google.com/xyz-playbook-test',
    }),
  });
  const interviewJson: any = await interviewRes.json();
  const interview = interviewJson.data;
  console.log(`✅ 5. Interview Scheduled: ${interview.id}`);

  // 5. Generate Playbook via API
  console.log('\n🧠 6. Calling POST /api/interviews/generate-playbook...');
  const playbookRes = await fetch('http://localhost:3001/api/interviews/generate-playbook', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidateId: candidate.id,
      jobId: job.id,
      interviewId: interview.id,
    }),
  });

  const playbookJson: any = await playbookRes.json();
  if (!playbookJson.success) {
    throw new Error('Playbook API failed: ' + JSON.stringify(playbookJson));
  }

  const playbook = playbookJson.data;
  console.log('\n📋 Playbook Generated Successfully!');
  console.log('----------------------------------------------------');
  console.log(`Candidate: ${playbook.candidate.name} (${playbook.candidate.experience} yrs)`);
  console.log(`Job Requisition: ${playbook.job.title} [${playbook.job.level}]`);
  console.log(`AI Screening Fit: ${playbook.screeningSummary.score}% (${playbook.screeningSummary.recommendation})`);
  console.log(`Skills Matched (${playbook.screeningSummary.skillsMatched.length}):`, playbook.screeningSummary.skillsMatched.join(', '));
  console.log(`Skills Missing (${playbook.screeningSummary.skillsMissing.length}):`, playbook.screeningSummary.skillsMissing.join(', '));

  console.log('\n🎯 Interviewer Briefing:');
  console.log(playbook.interviewerBriefing);

  console.log('\n⏱️ Recommended Time Allocation:');
  playbook.recommendedTimeAllocation.forEach((t: any) => {
    console.log(`   • ${t.phase} (${t.minutes} mins) - ${t.focus}`);
  });

  console.log(`\n❓ Synthesized Interview Questions (${playbook.questions.length} total):`);
  playbook.questions.forEach((q: any, i: number) => {
    console.log(`\n[#${i + 1}] [${q.category}] [Difficulty: ${q.difficulty}] Target: ${q.targetSkill || 'General'}`);
    console.log(`    Question: "${q.question}"`);
    console.log(`    Context & Objective: ${q.contextAndObjective}`);
    console.log(`    Expected Criteria:`);
    q.expectedAnswerCriteria.forEach((c: string) => console.log(`      - ${c}`));
    console.log(`    Scoring Rubric:`);
    console.log(`      • Score 1 (Unsatisfactory): ${q.scoringRubric.score1}`);
    console.log(`      • Score 3 (Baseline): ${q.scoringRubric.score3}`);
    console.log(`      • Score 5 (Exceptional): ${q.scoringRubric.score5}`);
    console.log(`    Red Flags:`, q.redFlags.join(' | '));
    console.log(`    Follow-up Probes:`, q.followUpProbes.join(' | '));
  });

  console.log('\n🎉 ALL Interview Playbook tests passed with flying colors!\n');
}

testInterviewPlaybook().catch((err) => {
  console.error('❌ Playbook test failed:', err);
  process.exit(1);
});
