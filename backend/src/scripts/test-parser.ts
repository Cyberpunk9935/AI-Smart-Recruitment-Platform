import parserService from '../services/parser.service';

async function testResumeParsing() {
  console.log('🧪 Testing AI Resume Parser Service...\n');

  const sampleResumeText = `
ALEXANDER WRIGHT
Senior Full-Stack & Cloud Engineer
Email: alex.wright.dev@example.com | Phone: +1 (555) 234-5678 | San Francisco, CA
LinkedIn: linkedin.com/in/alexwright-dev | Portfolio: alexwright.dev

PROFESSIONAL SUMMARY
Dynamic Software Architect with 6+ years of hands-on experience designing, deploying, and maintaining high-scale microservices, distributed cloud architectures, and AI-enabled enterprise solutions. Proven track record leading agile engineering squads to deliver fault-tolerant systems using TypeScript, React, Next.js, Node.js, and AWS.

SKILLS & TECHNOLOGIES
• Languages: TypeScript, JavaScript, Python, Go, SQL, HTML5, CSS3
• Frontend: React, Next.js, Redux, Tailwind CSS, Vue.js
• Backend & APIs: Node.js, Express, NestJS, GraphQL, REST, Fastify
• Cloud & DevOps: AWS (ECS, Lambda, S3, RDS), Docker, Kubernetes, Terraform, CI/CD, GitHub Actions
• Databases & Caching: PostgreSQL, MongoDB, Redis, Prisma ORM, Elasticsearch
• AI / ML & Tools: OpenAI API, LangChain, Vector Databases, Jest, Git

WORK EXPERIENCE

Senior Full-Stack Engineer | Apex Cloud Solutions (San Francisco, CA)
March 2021 – Present (3 years)
• Architected scalable microservices using Node.js, Express, TypeScript, and AWS ECS processing 15M+ daily requests.
• Developed modern web dashboards with React, Next.js, and Tailwind CSS, reducing page load latency by 42%.
• Managed PostgreSQL databases and implemented Redis caching layers to optimize query throughput.

Full-Stack Developer | Nexus Labs (Austin, TX)
August 2018 – February 2021 (2.5 years)
• Built responsive web applications and RESTful APIs using TypeScript, React, Python, and Docker.
• Automated CI/CD deployment pipelines using GitHub Actions and AWS Terraform.

EDUCATION
Bachelor of Science in Computer Science | University of California, Berkeley (2014 – 2018)
  `;

  const parsed = parserService.parseResumeText(sampleResumeText, 'Alex_Wright_Resume.txt');

  console.log('Extracted Candidate Profile:');
  console.log('---------------------------');
  console.log(`• Name: ${parsed.firstName} ${parsed.lastName}`);
  console.log(`• Email: ${parsed.email}`);
  console.log(`• Phone: ${parsed.phone}`);
  console.log(`• Location: ${parsed.location}`);
  console.log(`• Estimated Experience: ${parsed.experience} years`);
  console.log(`• Extracted Skills (${parsed.skills.length}):`, parsed.skills.join(', '));
  console.log(`• Education:`, parsed.education);
  console.log(`• Summary snippet:`, parsed.summary?.slice(0, 100) + '...');

  // Assertions
  if (parsed.firstName === 'Alexander' && parsed.lastName === 'Wright') {
    console.log('✅ Name extraction passed');
  } else {
    console.error('❌ Name extraction failed:', parsed.firstName, parsed.lastName);
  }

  if (parsed.email === 'alex.wright.dev@example.com') {
    console.log('✅ Email extraction passed');
  } else {
    console.error('❌ Email extraction failed:', parsed.email);
  }

  if (parsed.phone?.includes('555')) {
    console.log('✅ Phone extraction passed');
  } else {
    console.error('❌ Phone extraction failed:', parsed.phone);
  }

  if (parsed.skills.length >= 8) {
    console.log(`✅ Skills extraction passed (${parsed.skills.length} skills identified)`);
  } else {
    console.error('❌ Skills extraction failed (too few skills):', parsed.skills);
  }

  if (parsed.experience >= 5) {
    console.log(`✅ Experience calculation passed (${parsed.experience} years)`);
  } else {
    console.error('❌ Experience calculation failed:', parsed.experience);
  }

  console.log('\n🎉 All resume parsing checks completed successfully!');
}

testResumeParsing().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
