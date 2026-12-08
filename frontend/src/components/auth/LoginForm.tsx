'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Mail } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { SelectableRole } from '@/types';
import AuthLayout from './AuthLayout';
import FormError from './FormError';
import LoadingButton from './LoadingButton';
import PasswordInput from './PasswordInput';
import RoleSelector from './RoleSelector';
import PhoneInputWithCountry from '@/components/ui/PhoneInputWithCountry';
import {
  DEFAULT_COUNTRY_ISO,
  EMAIL_MAX_LENGTH,
  formatFullPhone,
  sanitizeEmailInput,
  validateEmail,
  validatePhoneNumber,
} from '@/lib/validation';
import {
  getDashboardRouteForRole,
  isSafeInternalRedirect,
  parseSelectableRole,
  ROLE_CONFIGS,
} from './authUtils';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading, login } = useAuth();

  const initialRole = parseSelectableRole(searchParams.get('role'));
  const [selectedRole, setSelectedRole] = useState<SelectableRole>(initialRole);
  const [email, setEmail] = useState('');
  const [countryIso, setCountryIso] = useState(DEFAULT_COUNTRY_ISO);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; phone?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nextParam = searchParams.get('next');

  useEffect(() => {
    const roleParam = searchParams.get('role');
    if (roleParam) {
      setSelectedRole(parseSelectableRole(roleParam));
    }
  }, [searchParams]);

  useEffect(() => {
    if (!authLoading && user) {
      const target = isSafeInternalRedirect(nextParam)
        ? nextParam
        : getDashboardRouteForRole(user.role);
      router.replace(target);
    }
  }, [authLoading, user, nextParam, router]);

  const validate = (): boolean => {
    const errors: { email?: string; phone?: string; password?: string } = {};
    const emailErr = validateEmail(email, { required: true });
    if (emailErr) {
      errors.email = emailErr;
    }
    const phoneErr = validatePhoneNumber(phone, countryIso, { required: false });
    if (phoneErr) {
      errors.phone = phoneErr;
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!validate()) {
      return;
    }

    const formattedPhone = formatFullPhone(countryIso, phone);

    setIsSubmitting(true);
    try {
      const authenticatedUser = await login({
        email: email.trim(),
        password,
        ...(formattedPhone ? { phone: formattedPhone } : {}),
        rememberMe,
        selectedRole,
      });

      const destination = isSafeInternalRedirect(nextParam)
        ? nextParam
        : getDashboardRouteForRole(authenticatedUser.role);
      router.push(destination);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Invalid login credentials. Please try again.';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeRoleMeta = ROLE_CONFIGS[selectedRole];

  return (
    <AuthLayout mode="login" selectedRole={selectedRole}>
      <div className="w-full mx-auto">
        <div className="mb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-md px-1 py-0.5 -ml-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
        </div>

        <div className="relative overflow-hidden rounded-3xl bg-[#FFFDF7]/70 backdrop-blur-xl border border-[#D4AF37]/45 ring-1 ring-inset ring-white/80 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.16),0_0_28px_-6px_rgba(212,175,55,0.2)] p-5 sm:p-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-14 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/45 to-transparent"
          />
          <div className="mb-5">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Welcome Back!
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#64748B]">
              Sign in to your account to continue.
            </p>
          </div>

          <div className="mb-5">
            <RoleSelector
              value={selectedRole}
              onChange={(role) => {
                setSelectedRole(role);
                setFormError(null);
              }}
              disabled={isSubmitting}
            />
          </div>

          <FormError message={formError} id="login-form-error" />

          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-[#1E293B] mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#64748B]">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={EMAIL_MAX_LENGTH}
                  required
                  disabled={isSubmitting}
                  value={email}
                  onChange={(e) => {
                    setEmail(sanitizeEmailInput(e.target.value));
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  onBlur={() => {
                    if (email.trim()) {
                      const err = validateEmail(email, { required: true });
                      setFieldErrors((prev) => ({ ...prev, email: err }));
                    }
                  }}
                  placeholder="name@company.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                  className={`w-full rounded-xl border bg-white pl-10 pr-4 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 shadow-xs transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50 disabled:text-slate-500 ${
                    fieldErrors.email
                      ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
                      : 'border-slate-300 hover:border-slate-400'
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p id="login-email-error" className="mt-1 text-xs font-medium text-[#EF4444]" role="alert">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <PhoneInputWithCountry
              id="login-phone"
              label="Phone Number"
              countryIso={countryIso}
              nationalNumber={phone}
              onCountryChange={(iso) => {
                setCountryIso(iso);
                if (phone.trim()) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    phone: validatePhoneNumber(phone, iso, { required: false }),
                  }));
                }
              }}
              onNumberChange={(val) => {
                setPhone(val);
                if (fieldErrors.phone) {
                  setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                }
              }}
              onBlur={() => {
                setFieldErrors((prev) => ({
                  ...prev,
                  phone: validatePhoneNumber(phone, countryIso, { required: false }),
                }));
              }}
              optionalTag
              disabled={isSubmitting}
              error={fieldErrors.phone}
              surface="light"
            />

            <PasswordInput
              id="login-password"
              name="password"
              label="Password"
              value={password}
              onChange={(val) => {
                setPassword(val);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              error={fieldErrors.password}
              rightLabelElement={
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded px-0.5"
                >
                  Forgot Password?
                </Link>
              }
            />

            <div className="flex items-center justify-between pt-0.5">
              <label
                htmlFor="remember-me"
                className="inline-flex items-center gap-2 cursor-pointer select-none"
              >
                <input
                  id="remember-me"
                  name="rememberMe"
                  type="checkbox"
                  checked={rememberMe}
                  disabled={isSubmitting}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 cursor-pointer accent-[#2563EB]"
                />
                <span className="text-xs sm:text-sm text-[#475569]">Remember me for 30 days</span>
              </label>
            </div>

            <LoadingButton
              type="submit"
              isLoading={isSubmitting}
              loadingText="Signing in..."
              className="mt-1"
            >
              {activeRoleMeta.signInButtonLabel}
            </LoadingButton>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-100 text-center space-y-2">
            <p className="text-xs sm:text-sm text-[#64748B]">
              Don&apos;t have an account?{' '}
              <Link
                href={`/register?role=${selectedRole}`}
                className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded px-0.5"
              >
                Create an account
              </Link>
            </p>
            <p className="text-xs text-[#64748B]">
              Looking for open roles?{' '}
              <Link
                href="/careers"
                className="font-semibold text-[#4F46E5] hover:text-[#4338CA] hover:underline rounded px-0.5"
              >
                Explore Public Careers Portal &rarr;
              </Link>
            </p>
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}
