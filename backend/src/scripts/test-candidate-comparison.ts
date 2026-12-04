async function testComparison() {
  console.log('🧪 Testing Multi-Candidate AI Comparison & Shortlisting Matrix API...\n');

  // 1. Authenticate
  const testEmail = `test.recruiter.${Date.now()}@recruitment.ai`;
  const registerRes = await fetch('http://localhost:3001/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'Password123!',
      firstName: 'Matrix',
      lastName: 'Evaluator',
      role: 'RECRUITER',
      company: 'TalentTech AI',
    }),
  });
  const regData: any = await registerRes.json();
  const token = regData.data?.token || regData.token;
  if (!token) throw new Error('Failed to get token: ' + JSON.stringify(regData));
  console.log('✅ 1. Authenticated as recruiter:', testEmail);

  // 2. Fetch or create Job
  const jobsRes = await fetch('http://localhost:3001/api/jobs', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const jobsData: any = await jobsRes.json();
  let targetJob = jobsData.data?.jobs?.[0] || jobsData.data?.[0];

  if (!targetJob) {
    const jobRes = await fetch('http://localhost:3001/api/jobs', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Principal Cloud Architect & AI Engineer',
        description: 'Architect scalable AI platforms using Next.js, Node.js, TypeScript, PostgreSQL, and Kubernetes.',
        requirements: ['7+ years software architecture experience', 'Expert in TypeScript, React, Next.js, and Node.js', 'Deep knowledge of AWS, Kubernetes, and Docker'],
        skills: ['TypeScript', 'Next.js', 'React', 'Node.js', 'PostgreSQL', 'Docker', 'Kubernetes', 'AWS', 'Python'],
        location: 'San Francisco, CA (Hybrid)',
        department: 'Engineering',
        level: 'Senior',
        salary_min: 160000,
        salary_max: 210000,
        currency: 'USD',
      }),
    });
    const created: any = await jobRes.json();
    targetJob = created.data || created;
  }
  console.log(`✅ 2. Target job: "${targetJob.title}" (ID: ${targetJob.id})`);

  // 3. Fetch candidates (need at least 2)
  const candRes = await fetch('http://localhost:3001/api/candidates?limit=5', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const candData: any = await candRes.json();
  let candidates = candData.data?.candidates || candData.data || [];

  // Create candidates if fewer than 2
  while (candidates.length < 3) {
    const idx = candidates.length + 1;
    const createC = await fetch('http://localhost:3001/api/candidates', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: `Candidate_${idx}`,
        lastName: `Engineer_${Date.now().toString().slice(-4)}`,
        email: `candidate.${idx}.${Date.now()}@example.com`,
        phone: `(555) 010-000${idx}`,
        location: 'San Francisco, CA',
        experience: idx === 1 ? 8 : idx === 2 ? 4 : 2,
        skills: idx === 1
          ? ['TypeScript', 'React', 'Next.js', 'Node.js', 'PostgreSQL', 'Docker', 'Kubernetes', 'AWS', 'Python', 'GraphQL']
          : idx === 2
          ? ['React', 'Node.js', 'JavaScript', 'MongoDB', 'Docker', 'Express']
          : ['JavaScript', 'HTML5', 'CSS3', 'React', 'Git'],
      }),
    });
    const cJson: any = await createC.json();
    if (cJson.data) candidates.push(cJson.data);
  }

  const candidateIds = candidates.slice(0, 3).map((c: any) => c.id);
  console.log(`✅ 3. Comparing ${candidateIds.length} candidates:`, candidates.slice(0, 3).map((c: any) => `${c.firstName} ${c.lastName} (${c.experience} yrs)`).join(' vs '));

  // 4. Call Comparison API
  const compareRes = await fetch('http://localhost:3001/api/screening/compare', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jobId: targetJob.id,
      candidateIds,
    }),
  });

  const compareResult: any = await compareRes.json();
  if (!compareResult.success) {
    throw new Error('Comparison API error: ' + JSON.stringify(compareResult));
  }

  const resData = compareResult.data;
  console.log('\n📊 4. AI Multi-Candidate Comparison Results:');
  console.log('   • Target Skills Count:', resData.targetSkills?.length);
  console.log('   • Top Candidate ID:', resData.topCandidateId);
  console.log('\n🏅 Candidate Rankings:');
  resData.candidates.forEach((c: any) => {
    console.log(`   Rank #${c.rank}: ${c.candidate.firstName} ${c.candidate.lastName}`);
    console.log(`     - Score: ${c.score}% (${c.recommendation})`);
    console.log(`     - Exp Delta: ${c.experienceDelta >= 0 ? `+${c.experienceDelta}` : c.experienceDelta} yrs`);
    console.log(`     - Matched Skills (${c.skillsMatched.length}):`, c.skillsMatched.join(', '));
    console.log(`     - Missing Skills (${c.skillsMissing.length}):`, c.skillsMissing.join(', '));
    console.log(`     - Unique Skills:`, c.uniqueSkills.length > 0 ? c.uniqueSkills.join(', ') : 'None');
    console.log(`     - Strengths:`, c.keyStrengths.join(' | '));
    console.log(`     - Concerns:`, c.concerns.length > 0 ? c.concerns.join(' | ') : 'None');
  });

  console.log('\n🤖 AI Comparative Synthesis:');
  console.log(resData.aiSummary);

  console.log('\n🎉 Multi-Candidate AI Comparison API test passed successfully!\n');
}

testComparison().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
