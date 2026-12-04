import React from 'react';
import Link from 'next/link';

export default function AuthFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="w-full pt-6 mt-6 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
      <span>&copy; {year} AI Smart Recruitment. All rights reserved.</span>
      <nav aria-label="Legal and support" className="flex items-center gap-4">
        <Link
          href="/privacy"
          className="hover:text-[#0F172A] transition-colors focus-visible:outline-none focus-visible:underline"
        >
          Privacy Policy
        </Link>
        <Link
          href="/terms"
          className="hover:text-[#0F172A] transition-colors focus-visible:outline-none focus-visible:underline"
        >
          Terms of Service
        </Link>
        <Link
          href="/support"
          className="hover:text-[#0F172A] transition-colors focus-visible:outline-none focus-visible:underline"
        >
          Help &amp; Support
        </Link>
      </nav>
    </footer>
  );
}
