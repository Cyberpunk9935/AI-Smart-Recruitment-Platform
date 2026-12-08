import {
  LayoutDashboard,
  Users,
  Briefcase,
  SlidersHorizontal,
  CalendarCheck,
  Kanban,
  Target,
  Building2,
  TrendingUp,
  ShieldCheck,
  FileText,
  UserCheck,
  Clock,
  Settings as SettingsIcon,
  Bell,
  CheckCircle2,
  Lock,
  Plus,
  MailPlus,
  Bookmark,
  MessageSquare,
  Code2,
  Compass,
  BookOpenCheck,
} from 'lucide-react';
import { UserRole } from '@/types';

export interface NavItemConfig {
  id: string;
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export function getNavItemsForRole(role?: UserRole | string | null): NavItemConfig[] {
  switch (role) {
    case 'CANDIDATE':
      return [
        { id: 'cand-dash', name: 'Dashboard', href: '/dashboard/candidate', icon: LayoutDashboard },
        { id: 'cand-profile', name: 'My Profile', href: '/candidate/profile', icon: Users },
        { id: 'cand-resumes', name: 'Resumes & Skills', href: '/candidate/resumes', icon: FileText },
        { id: 'cand-test', name: 'Skill Test', href: '/candidate/skill-test', icon: ShieldCheck },
        { id: 'cand-jobs', name: 'Browse Jobs', href: '/candidate/jobs', icon: Briefcase },
        { id: 'cand-explorer', name: 'Career Explorer', href: '/candidate/career-explorer', icon: Compass },
        { id: 'cand-recs', name: 'Recommended Jobs', href: '/candidate/recommendations', icon: Target },
        { id: 'cand-saved', name: 'Saved Jobs', href: '/candidate/saved-jobs', icon: Bookmark },
        { id: 'cand-apps', name: 'My Applications', href: '/candidate/applications', icon: FileText },
        { id: 'cand-assess', name: 'Skill Assessments', href: '/candidate/assessments', icon: Code2 },
        { id: 'cand-ints', name: 'Scheduled Interviews', href: '/candidate/interviews', icon: CalendarCheck },
        { id: 'cand-offers', name: 'Offer Letters', href: '/candidate/offers', icon: CheckCircle2 },
        { id: 'cand-msgs', name: 'Messages', href: '/candidate/messages', icon: MessageSquare },
        { id: 'cand-notif', name: 'Notifications', href: '/candidate/notifications', icon: Bell },
        { id: 'cand-analytics', name: 'My Analytics', href: '/analytics', icon: TrendingUp },
        { id: 'cand-settings', name: 'Account Settings', href: '/candidate/settings', icon: SettingsIcon },
      ];

    case 'HR':
    case 'HIRING_MANAGER':
      return [
        { id: 'hr-dash', name: 'Dashboard', href: '/dashboard/hr', icon: LayoutDashboard },
        { id: 'hr-reqs', name: 'Job Requisitions', href: '/hr/requisitions', icon: FileText },
        { id: 'hr-jobs', name: 'Job Management', href: '/jobs', icon: Briefcase },
        { id: 'hr-job-create', name: 'Create Job', href: '/jobs?action=create', icon: Plus },
        { id: 'hr-job-open', name: 'Published Jobs', href: '/jobs?status=OPEN', icon: CheckCircle2 },
        { id: 'hr-job-draft', name: 'Draft Jobs', href: '/jobs?status=DRAFT', icon: Clock },
        { id: 'hr-cands', name: 'Candidate Management', href: '/candidates', icon: Users },
        { id: 'hr-screen', name: 'Resume Screening', href: '/screening', icon: SlidersHorizontal },
        { id: 'hr-assess', name: 'Skill Assessments', href: '/assessments', icon: Code2 },
        { id: 'hr-pipeline', name: 'Recruitment Pipeline', href: '/pipeline', icon: Kanban },
        { id: 'hr-ints', name: 'Interviews & Feedback', href: '/interviews', icon: CalendarCheck },
        { id: 'hr-onboard', name: 'Onboarding', href: '/hr/onboarding', icon: UserCheck },
        { id: 'hr-compliance', name: 'Compliance & Audit', href: '/hr/compliance', icon: ShieldCheck },
        { id: 'hr-analytics', name: 'Analytics', href: '/analytics', icon: TrendingUp },
      ];

    case 'RECRUITER':
      return [
        { id: 'rec-dash', name: 'Dashboard', href: '/dashboard/recruiter', icon: LayoutDashboard },
        { id: 'rec-jobs', name: 'Job Management', href: '/jobs', icon: Briefcase },
        { id: 'rec-job-create', name: 'Create Job', href: '/jobs?action=create', icon: Plus },
        { id: 'rec-job-open', name: 'Published Jobs', href: '/jobs?status=OPEN', icon: CheckCircle2 },
        { id: 'rec-job-draft', name: 'Draft Jobs', href: '/jobs?status=DRAFT', icon: Clock },
        { id: 'rec-cands', name: 'Candidate Management', href: '/candidates', icon: Users },
        { id: 'rec-screen', name: 'Screening & Matching', href: '/screening', icon: SlidersHorizontal },
        { id: 'rec-assess', name: 'Skill Assessments', href: '/assessments', icon: Code2 },
        { id: 'rec-pipeline', name: 'Pipeline & Selection', href: '/pipeline', icon: Kanban },
        { id: 'rec-ints', name: 'Interviews', href: '/interviews', icon: CalendarCheck },
        { id: 'rec-onboard', name: 'Onboarding', href: '/hr/onboarding', icon: UserCheck },
        { id: 'rec-analytics', name: 'Analytics', href: '/analytics', icon: TrendingUp },
      ];

    case 'INTERVIEWER':
      return [
        { id: 'int-dash', name: 'Dashboard', href: '/dashboard/interviewer', icon: LayoutDashboard },
        { id: 'int-all', name: 'Assigned Interviews', href: '/interviews', icon: CalendarCheck },
        { id: 'int-upcoming', name: 'Upcoming Interviews', href: '/interviews?status=SCHEDULED', icon: Clock },
        { id: 'int-completed', name: 'Completed & Feedback', href: '/interviews?status=COMPLETED', icon: CheckCircle2 },
        { id: 'int-cands', name: 'Assigned Candidates', href: '/candidates', icon: Users },
        { id: 'int-prep', name: 'Interview Playbooks', href: '/screening', icon: BookOpenCheck },
        { id: 'int-analytics', name: 'My Analytics', href: '/analytics', icon: TrendingUp },
      ];

    case 'ADMIN':
      return [
        { id: 'adm-dash', name: 'Overview', href: '/dashboard/admin', icon: LayoutDashboard },
        { id: 'adm-users', name: 'User Management', href: '/dashboard/admin?tab=users', icon: Users },
        { id: 'adm-requests', name: 'Access Requests', href: '/dashboard/admin?tab=requests', icon: Clock },
        { id: 'adm-invites', name: 'Role Invitations', href: '/dashboard/admin?tab=invitations', icon: MailPlus },
        { id: 'adm-orgs', name: 'Organizations', href: '/dashboard/admin?tab=organizations', icon: Building2 },
        { id: 'adm-perms', name: 'Roles & Permissions', href: '/dashboard/admin?tab=permissions', icon: Lock },
        { id: 'adm-audit', name: 'Audit Logs', href: '/dashboard/admin?tab=audit', icon: FileText },
        { id: 'adm-settings', name: 'System Settings', href: '/dashboard/admin?tab=settings', icon: SettingsIcon },
        { id: 'adm-jobs', name: 'Job Management', href: '/jobs', icon: Briefcase },
        { id: 'adm-cands', name: 'Candidates', href: '/candidates', icon: Users },
        { id: 'adm-analytics', name: 'Analytics', href: '/analytics', icon: TrendingUp },
        { id: 'adm-compliance', name: 'Compliance', href: '/hr/compliance', icon: ShieldCheck },
      ];

    default:
      return [
        { id: 'def-dash', name: 'Dashboard', href: '/dashboard/candidate', icon: LayoutDashboard },
      ];
  }
}
