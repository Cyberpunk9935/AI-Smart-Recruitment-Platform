import { Request, Response, NextFunction } from 'express';

/**
 * Middleware to check if user has one of the required roles
 * @param allowedRoles Array of roles that are permitted
 */
export function requireRole(...allowedRoles: string[]) {
  return (req: any, res: Response, next: NextFunction) => {
    // Check if user is authenticated (attached by authMiddleware)
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized - Please log in',
      });
    }

    // Check if user's role is in allowed roles
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden - You do not have permission to access this resource',
      });
    }

    // User is authorized, proceed to next middleware/handler
    next();
  };
}

/**
 * Middleware to check if user has a specific permission
 * @param permission The permission name to check
 */
export function requirePermission(permission: string) {
  return async (req: any, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized - Please log in',
      });
    }

    // TODO: Check user permissions from database
    // For now, we'll implement basic role-based checks
    const userPermissions = getUserPermissions(req.user.role);

    if (!userPermissions.includes(permission)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden - You do not have this permission',
      });
    }

    next();
  };
}

/**
 * Get permissions for a given role
 * This is a temporary helper - will be replaced with database lookups
 */
function getUserPermissions(role: string): string[] {
  const rolePermissions: Record<string, string[]> = {
    CANDIDATE: [
      'view_own_profile',
      'view_own_applications',
      'view_own_interviews',
      'apply_to_jobs',
      'view_published_jobs',
    ],
    RECRUITER: [
      'create_jobs',
      'edit_jobs',
      'view_candidates',
      'screen_candidates',
      'schedule_interviews',
      'manage_pipeline',
      'view_analytics',
      'create_offers',
    ],
    HR: [
      'create_jobs',
      'edit_jobs',
      'view_candidates',
      'screen_candidates',
      'schedule_interviews',
      'manage_pipeline',
      'view_analytics',
      'create_offers',
      'view_recruiters',
      'view_interviewers',
      'manage_users',
    ],
    INTERVIEWER: [
      'view_assigned_interviews',
      'submit_feedback',
      'view_interview_schedule',
      'view_candidate_details_for_interview',
    ],
    ADMIN: [
      'manage_users',
      'manage_roles',
      'manage_permissions',
      'view_system_settings',
      'view_audit_logs',
      'create_jobs',
      'edit_jobs',
      'view_candidates',
      'screen_candidates',
      'schedule_interviews',
      'manage_pipeline',
      'view_analytics',
      'create_offers',
    ],
  };

  return rolePermissions[role] || [];
}

/**
 * Middleware to check record-level access (e.g., candidate can only view own profile)
 * This is called by specific endpoints that need to verify data ownership
 */
export function checkRecordAccess(
  getRecordOwnerId: (req: any) => string
) {
  return (req: any, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
      });
    }

    const recordOwnerId = getRecordOwnerId(req);

    // Admin can access any record
    if (req.user.role === 'ADMIN') {
      return next();
    }

    // Candidate can only access their own record
    if (req.user.role === 'CANDIDATE' && req.user.candidateId !== recordOwnerId) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden - You can only access your own records',
      });
    }

    next();
  };
}

/**
 * Extend Express Request type to include user
 */
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
        firstName?: string | null;
        lastName?: string | null;
        candidateId?: string | null;
        isActive?: boolean;
      };
    }
  }
}
