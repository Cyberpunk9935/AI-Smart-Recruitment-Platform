export interface CareerRoleDefinition {
  id: string;
  title: string;
  category: string;
  departments: string[];
  roleKeywords: string[];
  description: string;
  coreSkills: string[];
  preferredSkills: string[];
}

/**
 * Editable Career Explorer role catalog mapped to active platform departments & skills.
 * Core skills carry 2x weight compared to preferred skills during candidate role scoring.
 */
export const CAREER_ROLES_CATALOG: CareerRoleDefinition[] = [
  {
    id: 'data-analyst',
    title: 'Data Analyst',
    category: 'Data & Analytics',
    departments: ['Data & AI', 'Product', 'Operations'],
    roleKeywords: ['data analyst', 'business analyst', 'analytics', 'bi analyst'],
    description:
      'Transform structured datasets into actionable dashboards, cohort metrics, and business insights across product and operations teams.',
    coreSkills: ['SQL', 'Excel', 'Python'],
    preferredSkills: ['Tableau', 'Power BI', 'Pandas', 'Statistics', 'Data Analysis'],
  },
  {
    id: 'ai-ml-engineer',
    title: 'AI / Machine Learning Engineer',
    category: 'Data & AI',
    departments: ['Data & AI', 'Engineering'],
    roleKeywords: ['ai engineer', 'ml engineer', 'machine learning', 'aiml', 'llm'],
    description:
      'Design, evaluate, and ship applied ML models, LLM workflows, and intelligent ranking pipelines into production.',
    coreSkills: ['Python', 'Machine Learning', 'SQL'],
    preferredSkills: ['PyTorch', 'TensorFlow', 'Large Language Models (LLMs)', 'OpenAI API', 'Pandas', 'Docker'],
  },
  {
    id: 'full-stack-engineer',
    title: 'Full Stack Software Engineer',
    category: 'Engineering',
    departments: ['Engineering', 'Platform Engineering'],
    roleKeywords: ['full stack', 'fullstack', 'software engineer', 'web developer', 'frontend', 'react'],
    description:
      'Build end-to-end web applications from responsive TypeScript/React interfaces to scalable APIs and relational databases.',
    coreSkills: ['TypeScript', 'JavaScript', 'React', 'Node.js'],
    preferredSkills: ['Next.js', 'PostgreSQL', 'SQL', 'REST APIs', 'Docker', 'Tailwind CSS'],
  },
  {
    id: 'backend-distributed-engineer',
    title: 'Backend & Distributed Systems Engineer',
    category: 'Engineering',
    departments: ['Engineering', 'Platform Engineering', 'Infrastructure & Core Services'],
    roleKeywords: ['backend', 'distributed systems', 'systems architect', 'java developer', 'python developer', 'go'],
    description:
      'Architect high-throughput APIs, fault-tolerant microservices, caching layers, and cloud-native storage systems.',
    coreSkills: ['Node.js', 'PostgreSQL', 'System Design', 'SQL'],
    preferredSkills: ['Go', 'Python', 'Java', 'Docker', 'Kubernetes', 'Redis', 'gRPC', 'AWS'],
  },
  {
    id: 'devops-cloud-engineer',
    title: 'DevOps & Cloud Engineer',
    category: 'Infrastructure & Cloud',
    departments: ['Engineering', 'Platform Engineering', 'Infrastructure & Core Services'],
    roleKeywords: ['devops', 'sre', 'site reliability', 'cloud engineer', 'platform engineer', 'infrastructure'],
    description:
      'Automate CI/CD pipelines, container orchestration, infrastructure-as-code, and resilient cloud observability.',
    coreSkills: ['Docker', 'Kubernetes', 'AWS', 'CI/CD'],
    preferredSkills: ['Linux', 'Terraform', 'Nginx', 'Prometheus', 'Python', 'PostgreSQL'],
  },
  {
    id: 'product-analyst',
    title: 'Product Analyst',
    category: 'Product',
    departments: ['Product', 'Data & AI'],
    roleKeywords: ['product analyst', 'product strategist', 'product insights'],
    description:
      'Partner with product managers to define funnel telemetry, run A/B experiments, and guide roadmap prioritization with data.',
    coreSkills: ['SQL', 'Excel', 'Product Strategy'],
    preferredSkills: ['Data Analysis', 'Statistics', 'Tableau', 'Power BI', 'Communication'],
  },
  {
    id: 'product-ui-ux-designer',
    title: 'Product & UI/UX Designer',
    category: 'Design',
    departments: ['Design', 'Product'],
    roleKeywords: ['ux designer', 'ui designer', 'product designer'],
    description:
      'Craft intuitive user journeys, interactive prototypes, and accessible design systems from discovery through engineering handoff.',
    coreSkills: ['Figma', 'UX Design', 'UI Design'],
    preferredSkills: ['Product Strategy', 'HTML5', 'CSS3', 'React', 'Communication'],
  },
  {
    id: 'hr-talent-operations',
    title: 'HR & Talent Operations Specialist',
    category: 'People & Operations',
    departments: ['Human Resources', 'Operations'],
    roleKeywords: ['hr', 'human resources', 'people operations', 'operations manager', 'talent acquisition', 'recruiter', 'audit hr'],
    description:
      'Drive structured hiring operations, compliance audits, candidate experience, and workforce analytics.',
    coreSkills: ['Communication', 'Leadership', 'Recruitment'],
    preferredSkills: ['Excel', 'Operations', 'Agile / Scrum', 'Data Analysis'],
  },
  {
    id: 'growth-account-specialist',
    title: 'Growth & Account Strategist',
    category: 'Marketing & Sales',
    departments: ['Marketing', 'Sales'],
    roleKeywords: ['growth marketer', 'account manager', 'growth', 'marketing'],
    description:
      'Expand acquisition channels, optimize conversion funnels, and build long-term customer relationships.',
    coreSkills: ['Sales', 'Communication', 'Leadership'],
    preferredSkills: ['Excel', 'Data Analysis', 'Product Strategy'],
  },
];
