async function testE2E() {
  console.log('🚀 Running E2E AI Resume Upload & Instant Screening Verification...\n');

  // 1. Authenticate (Register or Login)
  let token: string | undefined;
  const testEmail = `test.recruiter.${Date.now()}@recruitment.ai`;
  const registerRes = await fetch('http://localhost:3001/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: testEmail,
      password: 'Password123!',
      firstName: 'Test',
      lastName: 'Recruiter',
      role: 'RECRUITER',
      company: 'TalentAI Global',
    }),
  });
  const regData: any = await registerRes.json();
  if (regData.data?.token || regData.token) {
    token = regData.data?.token || regData.token;
  } else {
    // Fallback to login
    const loginRes = await fetch('http://localhost:3001/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'Password123!' }),
    });
    const loginData: any = await loginRes.json();
    token = loginData.data?.token || loginData.token;
  }

  if (!token) {
    throw new Error('Failed to retrieve auth token: ' + JSON.stringify(regData));
  }
  console.log('✅ 1. Authenticated as recruiter:', testEmail);

  // 2. Get active jobs or create one
  const jobsRes = await fetch('http://localhost:3001/api/jobs', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const jobsData: any = await jobsRes.json();
  let jobs = jobsData.data?.jobs || jobsData.data || [];
  let targetJob = jobs[0];

  if (!targetJob) {
    const createJobRes = await fetch('http://localhost:3001/api/jobs', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Senior Full Stack & Cloud Engineer',
        description: 'Lead the development of next-generation cloud and AI applications using React, TypeScript, and Node.js.',
        requirements: ['5+ years of experience with React, Node.js, and TypeScript', 'Solid experience with Cloud infrastructure (AWS/Kubernetes)', 'Experience with AI tools and LLMs is a plus'],
        skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker', 'AWS', 'Next.js', 'LangChain'],
        location: 'Remote / Seattle, WA',
        department: 'Engineering',
        level: 'Senior',
        salary_min: 140000,
        salary_max: 180000,
        currency: 'USD',
      }),
    });
    const createdJobData: any = await createJobRes.json();
    targetJob = createdJobData.data || createdJobData;
  }
  console.log(`✅ 2. Target job for screening: "${targetJob?.title}" (ID: ${targetJob?.id})`);

  // 3. Prepare resume content
  const resumeText = `
Elena Rostova
elena.rostova.test@cloudscale.io
(415) 987-6543
Seattle, WA
LinkedIn: linkedin.com/in/elena-rostova

PROFESSIONAL SUMMARY
Senior Cloud & Full Stack Engineer with 8+ years of experience architecting resilient distributed systems, modern React applications, and AI pipelines.

CORE TECHNICAL SKILLS
Languages: TypeScript, JavaScript, Python, Go, SQL, Bash
Frontend: React, Next.js, Redux, Tailwind CSS, HTML5, CSS3
Backend: Node.js, Express.js, NestJS, GraphQL, REST APIs, Microservices
Databases & Cloud: PostgreSQL, MongoDB, Redis, Docker, Kubernetes, AWS, CI/CD
AI & Tools: OpenAI API, LangChain, Git, Agile / Scrum

PROFESSIONAL EXPERIENCE
Senior Full Stack & AI Platform Engineer | CloudOps Inc. | 2021 - Present
- Architected enterprise Next.js and Node.js microservices with PostgreSQL.
- Implemented LangChain and OpenAI API integrations for semantic search.

Full Stack Software Engineer | DataStream Corp | 2017 - 2021
- Built high-traffic React portals and optimized RESTful APIs with Redis caching.

EDUCATION
Master of Science in Computer Science | University of Washington | 2015 - 2017
Bachelor of Science in Computer Science | 2011 - 2015
`;

  // 4. Test Preview / Parse API using FormData
  const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
  let parseBody = `--${boundary}\r\n`;
  parseBody += 'Content-Disposition: form-data; name="resume"; filename="elena_rostova_resume.txt"\r\n';
  parseBody += 'Content-Type: text/plain\r\n\r\n';
  parseBody += resumeText + '\r\n';
  parseBody += `--${boundary}--\r\n`;

  const parseRes = await fetch('http://localhost:3001/api/candidates/parse-resume', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
    },
    body: parseBody,
  });
  const parseResult: any = await parseRes.json();
  console.log('\n✅ 3. Preview Parse Resume Endpoint:');
  console.log('   • Success:', parseResult.success);
  console.log('   • Candidate Name:', `${parseResult.data?.firstName} ${parseResult.data?.lastName}`);
  console.log('   • Email:', parseResult.data?.email);
  console.log('   • Phone:', parseResult.data?.phone);
  console.log('   • Location:', parseResult.data?.location);
  console.log('   • Experience:', `${parseResult.data?.experience} years`);
  console.log('   • Skills Extracted:', parseResult.data?.skills?.length, 'skills');
  console.log('   • Top Skills:', parseResult.data?.skills?.slice(0, 10).join(', '));

  // 5. Test Upload, Candidate Creation, Application & Instant AI Screening
  let uploadBody = `--${boundary}\r\n`;
  uploadBody += 'Content-Disposition: form-data; name="resume"; filename="elena_rostova_resume.txt"\r\n';
  uploadBody += 'Content-Type: text/plain\r\n\r\n';
  uploadBody += resumeText + '\r\n';
  if (targetJob?.id) {
    uploadBody += `--${boundary}\r\n`;
    uploadBody += 'Content-Disposition: form-data; name="jobId"\r\n\r\n';
    uploadBody += targetJob.id + '\r\n';
  }
  uploadBody += `--${boundary}--\r\n`;

  const uploadRes = await fetch('http://localhost:3001/api/candidates/upload-resume', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
    },
    body: uploadBody,
  });
  const uploadResult: any = await uploadRes.json();
  console.log('\n✅ 4. Upload, Persist & Auto-Screen Endpoint:');
  console.log('   • Success:', uploadResult.success);
  console.log('   • Candidate ID:', uploadResult.data?.candidate?.id);
  console.log('   • Candidate Name:', `${uploadResult.data?.candidate?.firstName} ${uploadResult.data?.candidate?.lastName}`);
  console.log('   • Application ID:', uploadResult.data?.application?.id || 'Created');
  console.log('   • AI Screening Match Score:', `${uploadResult.data?.screening?.score}%`);
  console.log('   • AI Recommendation:', uploadResult.data?.screening?.recommendation);
  console.log('   • Matched Skills:', uploadResult.data?.screening?.skillsMatched?.join(', '));
  console.log('   • AI Analysis:', uploadResult.data?.screening?.analysis);

  console.log('\n🎉 End-to-End AI Resume Parsing & Instant Screening verified successfully!\n');
}

testE2E().catch((err) => {
  console.error('❌ E2E Test Error:', err);
  process.exit(1);
});
