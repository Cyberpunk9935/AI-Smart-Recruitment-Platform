const API_BASE = 'http://localhost:3001/api';

async function request(url: string, options: any = {}): Promise<any> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data: any = await res.json();
  if (!res.ok) {
    const error: any = new Error(data.message || `HTTP ${res.status}`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

async function runEndToEndVerification() {
  console.log('================================================================');
  console.log('  AI SMART RECRUITMENT — END-TO-END LIFECYCLE VERIFICATION');
  console.log('================================================================\n');

  try {
    // 1. Health Check
    console.log('👉 [1/8] Verifying API Server Health...');
    const healthRes = await request(`${API_BASE}/health`, { method: 'GET' });
    console.log('   ✅ Backend Health Check Passed:', healthRes);

    // 2. User Registration / Authentication
    console.log('\n👉 [2/8] Authenticating / Registering Recruiter...');
    const email = `lead.recruiter_${Date.now()}@smartrecruit.ai`;
    const password = 'Password123!';
    let token = '';

    const registerRes = await request(`${API_BASE}/auth/register`, {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        firstName: 'Elena',
        lastName: 'Rostova',
        role: 'RECRUITER',
      }),
    });

    token = registerRes.data.token;
    console.log(`   ✅ User Registered: ${registerRes.data.user.firstName} ${registerRes.data.user.lastName} (${registerRes.data.user.email})`);
    console.log(`   🔑 JWT Token generated: ${token.slice(0, 20)}...`);

    const authHeaders = {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };

    // 3. Create Job Requisition
    console.log('\n👉 [3/8] Creating Job Requisition...');
    const jobPayload = {
      title: 'Senior Distributed Systems Engineer',
      department: 'Engineering',
      location: 'Remote, US',
      type: 'FULL_TIME',
      level: 'SENIOR',
      description: 'Architect and scale our real-time distributed data pipelines and microservices infrastructure.',
      requirements: [
        '5+ years experience in distributed systems',
        'Strong expertise in Go and microservices',
        'Experience with Kubernetes and PostgreSQL',
      ],
      skills: ['Go', 'Kubernetes', 'gRPC', 'Distributed Systems', 'PostgreSQL', 'Redis', 'Docker'],
      salary_min: 150000,
      salary_max: 190000,
    };

    const jobRes = await request(`${API_BASE}/jobs`, {
      method: 'POST',
      body: JSON.stringify(jobPayload),
      ...authHeaders,
    });
    const job = jobRes.data;
    console.log(`   ✅ Job Requisition Created: "${job.title}" [ID: ${job.id}]`);
    console.log(`      Department: ${job.department} | Level: ${job.level} | Salary: $${job.salary_min / 1000}k - $${job.salary_max / 1000}k`);

    // 4. Create Candidate Profile
    console.log('\n👉 [4/8] Creating Candidate Profile...');
    const candidatePayload = {
      firstName: 'Alexander',
      lastName: 'Vance',
      email: `alex.vance_${Date.now()}@example.com`,
      phone: '+1 (555) 349-8812',
      location: 'Seattle, WA',
      linkedIn: 'https://linkedin.com/in/alexandervance-dev',
      portfolio: 'https://alexvance.io',
      skills: ['Go', 'Kubernetes', 'gRPC', 'Distributed Systems', 'Docker', 'PostgreSQL', 'AWS'],
      experience: 6,
    };

    const candidateRes = await request(`${API_BASE}/candidates`, {
      method: 'POST',
      body: JSON.stringify(candidatePayload),
      ...authHeaders,
    });
    const candidate = candidateRes.data;
    console.log(`   ✅ Candidate Created: ${candidate.firstName} ${candidate.lastName} [ID: ${candidate.id}]`);
    console.log(`      Experience: ${candidate.experience} yrs | Skills: ${candidate.skills}`);

    // 5. Create Application (Funnel Intake)
    console.log('\n👉 [5/8] Creating Candidate Application to Job...');
    const appRes = await request(`${API_BASE}/applications`, {
      method: 'POST',
      body: JSON.stringify({
        candidateId: candidate.id,
        jobId: job.id,
        notes: 'Direct application via senior engineering portal.',
      }),
      ...authHeaders,
    });
    const application = appRes.data;
    console.log(`   ✅ Application Logged [ID: ${application.id}] in Stage: "${application.status}"`);

    // 6. Automated Multi-Factor AI Screening
    console.log('\n👉 [6/8] Executing Automated AI Resume Screening & Matching...');
    const screenRes = await request(`${API_BASE}/screening/screen`, {
      method: 'POST',
      body: JSON.stringify({
        candidateId: candidate.id,
        jobId: job.id,
      }),
      ...authHeaders,
    });
    const screening = screenRes.data;
    console.log(`   ✅ AI Screening Verdict: ${screening.recommendation}`);
    console.log(`      Match Score: ${screening.matchPercentage}% (Overall Quality Score: ${screening.score}/100)`);
    console.log(`      Matched Skills (${screening.skillsMatched.length}): ${screening.skillsMatched.join(', ')}`);
    console.log(`      Missing Skills (${screening.skillsMissing.length}): ${screening.skillsMissing.join(', ') || 'None'}`);
    console.log(`      AI Analysis: "${screening.analysis}"`);

    // 7. Pipeline Stage Progression
    console.log('\n👉 [7/8] Advancing Candidate Through Kanban Pipeline...');
    // Advance to SCREENING
    let updateApp = await request(`${API_BASE}/applications/${application.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'SCREENING', notes: 'Passed AI screening with Strong Match.' }),
      ...authHeaders,
    });
    console.log(`   Stage 1 -> "${updateApp.data.status}": Passed automated qualification check.`);

    // Advance to INTERVIEWING
    updateApp = await request(`${API_BASE}/applications/${application.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'INTERVIEWING', notes: 'Advancing to technical panel round.' }),
      ...authHeaders,
    });
    console.log(`   Stage 2 -> "${updateApp.data.status}": Scheduled for technical panel interview.`);

    // 8. Schedule Interview & Submit Scorecard Feedback
    console.log('\n👉 [8/8] Scheduling Interview Round & Submitting Scorecard Evaluation...');
    const interviewPayload = {
      applicationId: application.id,
      candidateId: candidate.id,
      type: 'TECHNICAL',
      scheduledDate: new Date(Date.now() + 2 * 86400000).toISOString(),
      duration: 60,
      meetingLink: 'https://meet.google.com/rec-ai-tech-eval',
    };

    const interviewRes = await request(`${API_BASE}/interviews`, {
      method: 'POST',
      body: JSON.stringify(interviewPayload),
      ...authHeaders,
    });
    const interview = interviewRes.data;
    console.log(`   ✅ Interview Scheduled [ID: ${interview.id}]`);
    console.log(`      Type: ${interview.type} | Duration: ${interview.duration} mins | Link: ${interview.meetingLink}`);

    // Submit evaluation feedback
    const feedbackPayload = {
      feedbackScore: 9,
      feedbackNotes:
        'Outstanding depth in Go concurrency patterns, distributed consensus algorithms (Raft/Paxos), and high-throughput microservices architecture. Strong hire recommendation.',
    };

    const feedbackRes = await request(`${API_BASE}/interviews/${interview.id}/feedback`, {
      method: 'POST',
      body: JSON.stringify(feedbackPayload),
      ...authHeaders,
    });
    const completedInterview = feedbackRes.data;
    console.log(`   ✅ Interview Evaluation Submitted!`);
    console.log(`      Status: ${completedInterview.status}`);
    console.log(`      Score: ${completedInterview.feedbackScore}/10`);
    console.log(`      Notes: "${completedInterview.feedbackNotes}"`);

    // Fetch Dashboard Analytics to ensure aggregates work
    console.log('\n👉 [Bonus] Verifying Dashboard Analytics Aggregation...');
    const analyticsRes = await request(`${API_BASE}/analytics/dashboard`, {
      method: 'GET',
      ...authHeaders,
    });
    console.log('   ✅ Analytics Dashboard Stats:');
    console.log('     ', JSON.stringify(analyticsRes.data, null, 2));

    console.log('\n================================================================');
    console.log('  🎉 COMPLETE 8-STAGE RECRUITMENT LIFECYCLE VERIFIED 100%!');
    console.log('================================================================\n');
  } catch (error: any) {
    console.error('\n❌ Verification Failed:');
    if (error.status) {
      console.error('   Status:', error.status);
      console.error('   Data:', JSON.stringify(error.data, null, 2));
    } else {
      console.error('   Message:', error.message);
    }
    process.exit(1);
  }
}

runEndToEndVerification();
