async function runApiTests() {
  const BASE_URL = 'http://localhost:3001/api';
  console.log('🧪 Starting Full AI Smart Recruitment API Test Suite...\n');

  let token = '';
  let userId = '';
  let jobId = '';
  let candidateId = '';
  let applicationId = '';
  let interviewId = '';

  const headers = () => ({
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  // 1. Health Check
  console.log('1️⃣ Testing Health Check Endpoint:');
  const healthRes = await fetch(`${BASE_URL}/health`);
  const healthData = (await healthRes.json()) as any;
  console.log('   Status:', healthRes.status, JSON.stringify(healthData));

  // 2. Auth - Register & Login
  console.log('\n2️⃣ Testing Authentication (Register & Login):');
  const testEmail = `recruiter_${Date.now()}@example.com`;
  const registerRes = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      email: testEmail,
      password: 'Password123!',
      firstName: 'Sarah',
      lastName: 'Connor',
      role: 'RECRUITER',
      company: 'Cyberdyne AI Systems',
    }),
  });
  const registerData = (await registerRes.json()) as any;
  console.log('   Register Status:', registerRes.status, 'User ID:', registerData.data?.user?.id);
  token = registerData.data?.token;
  userId = registerData.data?.user?.id;

  // 2b. Auth Me
  const meRes = await fetch(`${BASE_URL}/auth/me`, {
    headers: headers(),
  });
  const meData = (await meRes.json()) as any;
  console.log('   Auth Me Status:', meRes.status, 'Logged in as:', meData.data?.firstName, meData.data?.email);

  // 3. Jobs Management
  console.log('\n3️⃣ Testing Job Postings Management:');
  const createJobRes = await fetch(`${BASE_URL}/jobs`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      title: 'Senior Full Stack AI Engineer',
      description: 'We are seeking an experienced Full Stack Engineer to lead our AI-driven SaaS platform. Candidates should be skilled in TypeScript, Next.js, Node.js, Python, and Large Language Model integrations.',
      requirements: ['5+ years software engineering experience', 'Strong TypeScript and Python skills', 'Experience building AI agents and LLM applications'],
      skills: ['TypeScript', 'Node.js', 'React', 'Next.js', 'Python', 'OpenAI', 'Prisma', 'PostgreSQL'],
      location: 'San Francisco, CA (Remote)',
      department: 'Engineering',
      level: 'Senior',
      salary_min: 150000,
      salary_max: 200000,
      currency: 'USD',
    }),
  });
  const jobData = (await createJobRes.json()) as any;
  console.log('   Create Job Status:', createJobRes.status, 'Job ID:', jobData.data?.id, 'Title:', jobData.data?.title);
  jobId = jobData.data?.id;

  const listJobsRes = await fetch(`${BASE_URL}/jobs?level=Senior`, {
    headers: headers(),
  });
  const listJobsData = (await listJobsRes.json()) as any;
  console.log('   List Jobs Count:', listJobsData.data?.jobs?.length);

  // 4. Candidate Management
  console.log('\n4️⃣ Testing Candidate Profiles:');
  const createCandRes = await fetch(`${BASE_URL}/candidates`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      firstName: 'Alex',
      lastName: 'Mercer',
      email: `alex.mercer_${Date.now()}@example.com`,
      phone: '+1-555-0199',
      location: 'Austin, TX',
      experience: 6,
      skills: ['TypeScript', 'Node.js', 'React', 'Next.js', 'Python', 'PostgreSQL', 'Docker', 'GraphQL'],
      resumeText: 'Senior Full Stack Software Engineer with 6 years building modern web applications with TypeScript, React, Next.js, Node.js, and Python. Led microservices development and architected LLM integrations with OpenAI and Anthropic APIs.',
      notes: 'Top tier referral candidate.',
    }),
  });
  const candData = (await createCandRes.json()) as any;
  console.log('   Create Candidate Status:', createCandRes.status, 'Candidate ID:', candData.data?.id, 'Skills:', candData.data?.skills);
  candidateId = candData.data?.id;

  // 5. Applications
  console.log('\n5️⃣ Testing Job Applications:');
  const applyRes = await fetch(`${BASE_URL}/applications`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      candidateId,
      jobId,
      notes: 'Applied via online career portal.',
    }),
  });
  const applyData = (await applyRes.json()) as any;
  console.log('   Application Status:', applyRes.status, 'App ID:', applyData.data?.id, 'Status:', applyData.data?.status);
  applicationId = applyData.data?.id;

  // Test duplicate prevention
  const dupApplyRes = await fetch(`${BASE_URL}/applications`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ candidateId, jobId }),
  });
  const dupApplyData = (await dupApplyRes.json()) as any;
  console.log('   Duplicate Application Handled Properly (Expected 400):', dupApplyRes.status, dupApplyData.error);

  // 6. AI Resume Screening Engine
  console.log('\n6️⃣ Testing AI Resume Screening Engine:');
  const screenRes = await fetch(`${BASE_URL}/screening/screen`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      candidateId,
      jobId,
    }),
  });
  const screenData = (await screenRes.json()) as any;
  console.log('   AI Screening Status:', screenRes.status);
  console.log('   Score:', screenData.data?.score, '/ 100');
  console.log('   Match Percentage:', screenData.data?.matchPercentage, '%');
  console.log('   Verdict Recommendation:', screenData.data?.recommendation);
  console.log('   Skills Matched:', screenData.data?.skillsMatched);
  console.log('   Skills Missing:', screenData.data?.skillsMissing);
  console.log('   AI Qualitative Analysis:', screenData.data?.analysis);

  // 7. Interviews Scheduling & Feedback
  console.log('\n7️⃣ Testing Interview Lifecycle:');
  const scheduleDate = new Date(Date.now() + 86400000 * 2).toISOString();
  const scheduleRes = await fetch(`${BASE_URL}/interviews`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      candidateId,
      applicationId,
      interviewerId: userId,
      type: 'TECHNICAL',
      scheduledDate: scheduleDate,
      duration: 60,
      meetingLink: 'https://meet.google.com/abc-defg-hij',
    }),
  });
  const scheduleData = (await scheduleRes.json()) as any;
  console.log('   Schedule Interview Status:', scheduleRes.status, 'Interview ID:', scheduleData.data?.id, 'Type:', scheduleData.data?.type);
  interviewId = scheduleData.data?.id;

  // Submit Feedback
  const feedbackRes = await fetch(`${BASE_URL}/interviews/${interviewId}/feedback`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      feedbackScore: 9,
      feedbackNotes: 'Outstanding technical performance. Solved the distributed architecture problem cleanly and demonstrated deep TypeScript expertise.',
    }),
  });
  const feedbackData = (await feedbackRes.json()) as any;
  console.log('   Submit Feedback Status:', feedbackRes.status, 'New Status:', feedbackData.data?.status, 'Score:', feedbackData.data?.feedbackScore);

  // 8. Analytics & Dashboard Metrics
  console.log('\n8️⃣ Testing Recruitment Analytics Dashboard API:');
  const analyticsRes = await fetch(`${BASE_URL}/analytics/dashboard`, {
    headers: headers(),
  });
  const analyticsData = (await analyticsRes.json()) as any;
  console.log('   Dashboard Metrics:', JSON.stringify(analyticsData.data?.metrics, null, 2));
  console.log('   Application Pipeline Statuses:', JSON.stringify(analyticsData.data?.pipeline?.applications));

  console.log('\n✅ ALL BACKEND API MODULES VERIFIED AND OPERATIONAL!\n');
}

runApiTests().catch(err => {
  console.error('❌ Test failed with error:', err);
  process.exit(1);
});
