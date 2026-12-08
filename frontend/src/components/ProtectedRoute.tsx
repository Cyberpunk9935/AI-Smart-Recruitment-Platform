'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types';
import { getDashboardRouteForRole } from '@/components/auth/authUtils';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        const nextParam = pathname && pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : '';
        router.replace(`/login${nextParam}`);
      } else if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
        router.replace(getDashboardRouteForRole(user.role));
      }
    }
  }, [user, isLoading, allowedRoles, router, pathname]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#090d16] text-[var(--text-primary)] gap-3">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs text-[var(--text-muted)] font-medium tracking-wide">
          Authenticating session &amp; verifying RBAC permissions...
        </p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
        <h2 className="text-lg font-bold text-[var(--text-primary)] mb-1">You do not have permission to access this page.</h2>
        <p className="text-xs text-[var(--text-muted)] max-w-md mb-4">
          Your role (<span className="text-[var(--text-primary)] font-mono">{user.role}</span>) is not authorized for this route.
        </p>
        <button
          onClick={() => router.replace(getDashboardRouteForRole(user.role))}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
        >
          Return to My Role Dashboard
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
