import { z } from 'zod';

// Auth validators
export const passwordPolicySchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const selectableRoleSchema = z.enum([
  'CANDIDATE',
  'HR_RECRUITER',
  'HR',
  'RECRUITER',
  'INTERVIEWER',
  'ADMIN',
]);

const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;

export const strictEmailSchema = z
  .string()
  .trim()
  .min(1, 'Email address is required')
  .max(254, 'Email address must not exceed 254 characters')
  .email('Please enter a valid email address')
  .refine((val) => (val.split('@')[0]?.length || 0) <= 64, 'Email username before @ must not exceed 64 characters')
  .refine(
    (val) =>
      !val.includes('..') &&
      !val.startsWith('.') &&
      !val.includes('.@') &&
      !val.includes('@.') &&
      STRICT_EMAIL_REGEX.test(val),
    'Please enter a valid email address (e.g. name@company.com)'
  );

export const optionalPhoneSchema = z
  .string()
  .trim()
  .max(20, 'Phone number must not exceed 20 characters')
  .refine((val) => {
    if (!val) return true;
    if (/[^+\d\s().-]/.test(val)) return false;
    const digits = val.replace(/[^\d]/g, '');
    return digits.length >= 7 && digits.length <= 15 && !/^(\d)\1+$/.test(digits);
  }, 'Please enter a valid phone number (7 to 15 digits with optional country code)')
  .optional();

export const registerSchema = z.object({
  email: strictEmailSchema,
  password: passwordPolicySchema,
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
  phone: optionalPhoneSchema,
  selectedRole: selectableRoleSchema.optional(),
  requestedSubRole: z.enum(['HR', 'RECRUITER']).optional(),
  invitationCode: z.string().trim().max(256).optional(),
  approvalNotes: z.string().trim().max(500).optional(),
  verificationCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Please enter the 6-digit verification code sent to your email')
    .optional(),
});

export const sendVerificationCodeSchema = z.object({
  email: strictEmailSchema,
  firstName: z.string().trim().max(100).optional(),
});

export const loginSchema = z.object({
  email: strictEmailSchema,
  password: z.string().min(1, 'Password is required'),
  phone: optionalPhoneSchema,
  rememberMe: z.boolean().optional(),
  selectedRole: selectableRoleSchema.optional(),
});

export const forgotPasswordSchema = z.object({
  email: strictEmailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Invalid or expired reset link'),
  password: passwordPolicySchema,
});

// Screening validators
export const screenApplicantSchema = z.object({
  applicantId: z.string().uuid('Invalid applicant ID'),
  jobId: z.string().uuid('Invalid job ID'),
  resumeText: z.string().min(10, 'Resume text is required'),
  requiredSkills: z.array(z.string()).min(1, 'At least one required skill is needed'),
  minExperience: z.number().min(0, 'Minimum experience cannot be negative').optional(),
});

export const screenAllApplicantsSchema = z.object({
  jobId: z.string().uuid('Invalid job ID'),
});

// Alert validators
export const createAlertSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  type: z.enum(['EMAIL', 'SLACK', 'IN_APP']),
  message: z.string().min(1, 'Message is required').max(1000),
  recipientEmail: z.string().email('Invalid recipient email').optional(),
  slackChannel: z.string().optional(),
});

// Application validators
export const updateApplicationStatusSchema = z.object({
  applicationId: z.string().uuid('Invalid application ID'),
  status: z.enum(['APPLIED', 'SCREENING', 'SHORTLISTED', 'REJECTED', 'ACCEPTED']),
});

// Analytics validators
export const getAnalyticsSchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  jobId: z.string().uuid().optional(),
  groupBy: z.enum(['DAY', 'WEEK', 'MONTH']).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ScreenApplicantInput = z.infer<typeof screenApplicantSchema>;
export type ScreenAllApplicantsInput = z.infer<typeof screenAllApplicantsSchema>;
export type CreateAlertInput = z.infer<typeof createAlertSchema>;
export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusSchema>;
export type GetAnalyticsInput = z.infer<typeof getAnalyticsSchema>;
