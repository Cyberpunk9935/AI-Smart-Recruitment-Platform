import { SelectableRole, UserRole } from '@/types';

export interface RoleMeta {
  id: SelectableRole;
  label: string;
  cardDescription: string;
  signInButtonLabel: string;
  brandingHeading: string;
  brandingDescription: string;
  brandingFeatures: string[];
}

export const ROLE_CONFIGS: Record<SelectableRole, RoleMeta> = {
  CANDIDATE: {
    id: 'CANDIDATE',
    label: 'Candidate',
    cardDescription: 'Find jobs and track your applications.',
    signInButtonLabel: 'Sign In as Candidate',
    brandingHeading: 'Your Next Career Opportunity Starts Here.',
    brandingDescription:
      'Discover tailored opportunities, upload your resume, showcase your skills, and track every stage of your hiring journey.',
    brandingFeatures: [
      'Discover job opportunities',
      'Upload your resume',
      'Track applications',
      'View interview schedules',
    ],
  },
  HR_RECRUITER: {
    id: 'HR_RECRUITER',
    label: 'HR / Recruiter',
    cardDescription: 'Manage recruitment and candidate hiring.',
    signInButtonLabel: 'Sign In as HR / Recruiter',
    brandingHeading: 'Hire Smarter. Build Better Teams.',
    brandingDescription:
      'Streamline hiring pipelines with AI resume screening, candidate ranking, interview orchestration, and automated onboarding.',
    brandingFeatures: [
      'AI-powered resume screening',
      'Intelligent candidate matching',
      'Recruitment automation',
      'Hiring analytics',
    ],
  },
  INTERVIEWER: {
    id: 'INTERVIEWER',
    label: 'Interviewer',
    cardDescription: 'Conduct interviews and submit evaluations.',
    signInButtonLabel: 'Sign In as Interviewer',
    brandingHeading: 'Make Every Interview Count.',
    brandingDescription:
      'Access assigned interview panels, review authorized candidate briefs and AI playbooks, and deliver structured evaluations.',
    brandingFeatures: [
      'View assigned interviews',
      'Review candidate information',
      'Submit structured evaluations',
      'Track interview schedules',
    ],
  },
  ADMIN: {
    id: 'ADMIN',
    label: 'Administrator',
    cardDescription: 'Manage users, permissions and platform settings.',
    signInButtonLabel: 'Sign In as Administrator',
    brandingHeading: 'Manage Your Recruitment Ecosystem.',
    brandingDescription:
      'Govern role-based permissions, review access requests, monitor audit logs, and configure enterprise security controls.',
    brandingFeatures: [
      'User and role management',
      'Secure access control',
      'System activity monitoring',
      'Platform administration',
    ],
  },
};

export const ROLE_ORDER: SelectableRole[] = [
  'CANDIDATE',
  'HR_RECRUITER',
  'INTERVIEWER',
  'ADMIN',
];

export function parseSelectableRole(raw?: string | null): SelectableRole {
  if (!raw) return 'CANDIDATE';
  const upper = raw.toUpperCase();
  if (upper === 'HR_RECRUITER' || upper === 'HR' || upper === 'RECRUITER') return 'HR_RECRUITER';
  if (upper === 'INTERVIEWER') return 'INTERVIEWER';
  if (upper === 'ADMIN') return 'ADMIN';
  return 'CANDIDATE';
}

export function getDashboardRouteForRole(role?: UserRole | string | null): string {
  switch (role) {
    case 'CANDIDATE':
      return '/dashboard/candidate';
    case 'HR':
    case 'HIRING_MANAGER':
      return '/dashboard/hr';
    case 'RECRUITER':
      return '/dashboard/recruiter';
    case 'INTERVIEWER':
      return '/dashboard/interviewer';
    case 'ADMIN':
      return '/dashboard/admin';
    default:
      return '/dashboard/candidate';
  }
}

export function isSafeInternalRedirect(path?: string | null): path is string {
  if (!path) return false;
  if (!path.startsWith('/')) return false;
  if (path.startsWith('//')) return false;
  if (path.includes('\\')) return false;
  return true;
}

export interface PasswordCheckResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
    noPersonalInfo: boolean;
  };
  isValid: boolean;
}

const COMMON_WEAK = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'admin123',
  'welcome1',
  'welcome123',
  'letmein123',
]);

export function evaluatePasswordStrength(password: string, email?: string): PasswordCheckResult {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const lower = password.toLowerCase();
  const localPart = email ? email.split('@')[0]?.trim().toLowerCase() : '';
  const containsEmailPart = Boolean(localPart && localPart.length >= 3 && lower.includes(localPart));
  const isCommon = COMMON_WEAK.has(lower);
  const noPersonalInfo = password.length > 0 && !containsEmailPart && !isCommon;

  const passedCount = [minLength, hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  let label: 'Weak' | 'Fair' | 'Good' | 'Strong' = 'Weak';

  if (password.length === 0) {
    score = 0;
    label = 'Weak';
  } else if (!minLength || !noPersonalInfo || passedCount <= 2) {
    score = 1;
    label = 'Weak';
  } else if (passedCount === 3) {
    score = 2;
    label = 'Fair';
  } else if (passedCount === 4) {
    score = 3;
    label = 'Good';
  } else {
    score = 4;
    label = 'Strong';
  }

  const isValid =
    minLength && hasUpper && hasLower && hasNumber && hasSpecial && noPersonalInfo;

  return {
    score,
    label,
    checks: {
      minLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
      noPersonalInfo,
    },
    isValid,
  };
}
