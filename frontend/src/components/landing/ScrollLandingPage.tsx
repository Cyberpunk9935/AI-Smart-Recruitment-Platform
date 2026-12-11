'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import {
  ArrowRight,
  ArrowDown,
  BrainCircuit,
  Code2,
  ShieldCheck,
  BookOpenCheck,
  BadgeDollarSign,
  UserCheck,
  Sparkles,
  Users,
  Kanban,
  CalendarCheck,
  Lock,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getDashboardRouteForRole } from '@/components/auth/authUtils';
import SculpturalCoilCanvas from './SculpturalCoilCanvas';

const displaySerif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-editorial-serif',
});

const uiSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-editorial-sans',
});

const CAPABILITY_CARDS = [
  {
    id: 'ats',
    title: 'AI ATS Screening',
    tag: '0–100 Fit Score · Gap Coach',
    desc: 'Semantic resume parsing, skill alias normalization, and candidate-facing ATS Fit Check coaching before submitting.',
    icon: BrainCircuit,
    col: 'left',
  },
  {
    id: 'sandbox',
    title: 'Coding & Design Sandbox',
    tag: 'Isolated Worker · 1.5s Guard',
    desc: 'Live JavaScript test-case execution in Web Workers paired with structured System Design architecture blueprints.',
    icon: Code2,
    col: 'right',
  },
  {
    id: 'tiers',
    title: 'Verified Skill Tiers',
    tag: 'Proctored · Tier A–D Badges',
    desc: 'Camera, microphone, and fullscreen-monitored assessments awarding verifiable Tier A–D mastery credentials.',
    icon: ShieldCheck,
    col: 'left',
  },
  {
    id: 'playbooks',
    title: 'Interview Playbooks',
    tag: 'Gap Probes · Live Scorecard',
    desc: 'Role-calibrated interview guides targeting resume gaps with 1–5 scoring rubrics and instant interviewer feedback.',
    icon: BookOpenCheck,
    col: 'right',
  },
  {
    id: 'offers',
    title: 'Offer & Salary AI',
    tag: 'Market Bands · Counter-Offer Risk',
    desc: 'Automated JD drafting, multi-currency compensation benchmarking, and tokenized offer acceptance portals.',
    icon: BadgeDollarSign,
    col: 'left',
  },
  {
    id: 'onboarding',
    title: 'Automated Onboarding',
    tag: 'Tasks · Compliance Docs',
    desc: 'Post-offer hardware provisioning checklists, welcome workflows, and candidate compliance document verification.',
    icon: UserCheck,
    col: 'right',
  },
];

const ROLE_PREVIEWS = [
  {
    id: 'CANDIDATE',
    label: 'Candidate',
    icon: Users,
    headline: 'Career Explorer, ATS Fit Coach & Verified Assessments',
    summary:
      'Discover matched roles, check ATS keyword alignment with tailored resume bullet suggestions, earn Tier A–D skill badges, and track applications to onboarding.',
    highlights: [
      'Real-time ATS Fit Check on every open job before applying',
      'Interactive Career Explorer with employment-type & skill matching',
      'Proctored Coding Sandbox, Voice responses & tokenized Offer Portal',
    ],
    ctaLabel: 'Browse Open Roles',
    ctaHref: '/careers',
  },
  {
    id: 'RECRUITER',
    label: 'Recruiter',
    icon: Kanban,
    headline: 'AI Screening, Kanban Pipeline & One-Click JD Drafting',
    summary:
      'Generate market-calibrated job descriptions, screen resumes in seconds, compare shortlisted applicants side-by-side, and move candidates seamlessly through offers.',
    highlights: [
      'AI Job Description Generator & Market Salary Band Checker',
      'Drag-and-drop Pipeline Kanban with real-time WebSocket updates',
      'Side-by-side Candidate Comparison & AI Interview Playbook dispatch',
    ],
    ctaLabel: 'Open Recruiter Portal',
    ctaHref: '/login',
  },
  {
    id: 'INTERVIEWER',
    label: 'Interviewer',
    icon: CalendarCheck,
    headline: 'Assigned Schedules, Gap Probes & Live Rubric Scoring',
    summary:
      'Access only assigned candidates with structured technical rubrics, 60-minute session timelines, red-flag checks, and live star scorecards.',
    highlights: [
      'Role-scoped candidate briefs & targeted skill-gap follow-up probes',
      'Live 1–5 question scorecard converting cleanly into 1–10 evaluations',
      'Automated 24h & 1h interview schedule reminders',
    ],
    ctaLabel: 'Interviewer Sign In',
    ctaHref: '/login',
  },
  {
    id: 'HR_ADMIN',
    label: 'HR & Admin',
    icon: Lock,
    headline: 'Requisition Governance, Onboarding & RBAC Audit Trail',
    summary:
      'Control role-based access invitations, monitor SLA compliance, approve skill-retake requests, verify candidate onboarding documents, and audit security events.',
    highlights: [
      '6-role RBAC enforcement with immutable security & PII audit logs',
      'Pre-boarding provisioning plans & compliance document approvals',
      'Executive analytics across funnel conversion & time-to-hire',
    ],
    ctaLabel: 'Admin & HR Login',
    ctaHref: '/login',
  },
];

function CircleArrow({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center justify-center w-5 h-5 rounded-full transition-transform duration-200 group-hover:translate-x-0.5 ${
        dark ? 'bg-[#09090B] text-white' : 'bg-white text-[#09090B]'
      }`}
    >
      <ArrowRight className="w-3 h-3" strokeWidth={2.2} />
    </span>
  );
}

export default function ScrollLandingPage() {
  const { user } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeRoleIdx, setActiveRoleIdx] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 70,
    damping: 22,
    mass: 0.45,
  });

  const heroOpacity = useTransform(smoothProgress, [0, 0.14], [1, 0]);
  const heroY = useTransform(smoothProgress, [0, 0.14], [0, -36]);
  const colLeftY = useTransform(smoothProgress, [0.38, 0.78], [28, -28]);
  const colRightY = useTransform(smoothProgress, [0.38, 0.78], [-24, 34]);

  const primaryHref = user ? getDashboardRouteForRole(user.role) : '/register';
  const primaryLabel = user ? 'Open Workspace' : 'Get Started';
  const activeRole = ROLE_PREVIEWS[activeRoleIdx];

  return (
    <div
      ref={containerRef}
      className={`${displaySerif.variable} ${uiSans.variable} relative min-h-screen bg-[#050507] text-[#F4F4F6] overflow-x-clip selection:bg-white/25 selection:text-white`}
      style={{ fontFamily: 'var(--font-editorial-sans), system-ui, sans-serif' }}
    >
      {/* Fixed 3D Scroll-Driven Sculptural Kinetic Backdrop */}
      <SculpturalCoilCanvas scrollProgress={smoothProgress} />

      {/* Top Scroll Progress Line */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: smoothProgress }}
        className="fixed top-0 inset-x-0 h-[2px] origin-left bg-gradient-to-r from-white/30 via-white to-white/40 z-50 pointer-events-none"
      />

      {/* Floating Editorial Top Bar (Matches Reference Pill Navbar) */}
      <header className="fixed top-0 inset-x-0 z-40 h-20 px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-4 pointer-events-none">
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-2.5 text-white hover:opacity-90 transition-opacity"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-white/90"
          >
            <circle cx="12" cy="12" r="3" fill="currentColor" />
            <circle cx="12" cy="4" r="1.6" fill="currentColor" opacity="0.85" />
            <circle cx="19" cy="8" r="1.6" fill="currentColor" opacity="0.7" />
            <circle cx="19" cy="16" r="1.6" fill="currentColor" opacity="0.85" />
            <circle cx="12" cy="20" r="1.6" fill="currentColor" opacity="0.7" />
            <circle cx="5" cy="16" r="1.6" fill="currentColor" opacity="0.85" />
            <circle cx="5" cy="8" r="1.6" fill="currentColor" opacity="0.7" />
          </svg>
          <span
            className="text-xl tracking-tight font-medium text-white"
            style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
          >
            RecruitAI.
          </span>
        </Link>

        {/* Centered Frosted Pill Navigation */}
        <nav
          aria-label="Primary landing navigation"
          className="pointer-events-auto hidden md:flex items-center gap-6 px-6 py-2 rounded-full bg-white/[0.06] backdrop-blur-xl border border-white/[0.12] text-xs font-medium text-white/80 shadow-[0_8px_30px_rgba(0,0,0,0.45)]"
        >
          <a href="#platform" className="hover:text-white transition-colors">
            Platform
          </a>
          <a href="#capabilities" className="hover:text-white transition-colors">
            Capabilities
          </a>
          <a href="#workflows" className="hover:text-white transition-colors">
            Workspaces
          </a>
          <Link href="/careers" className="hover:text-white transition-colors">
            Careers
          </Link>
        </nav>

        {/* Right High-Contrast White Pill Action */}
        <div className="pointer-events-auto flex items-center gap-2.5">
          {!user && (
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-full text-xs font-medium text-white/80 hover:text-white transition-colors"
            >
              Sign In
            </Link>
          )}
          <Link
            href={primaryHref}
            className="group inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-neutral-100 text-[#09090B] text-xs font-semibold tracking-tight transition-all shadow-[0_4px_20px_rgba(255,255,255,0.18)]"
          >
            <span>{primaryLabel}</span>
            <CircleArrow dark />
          </Link>
        </div>
      </header>

      {/* Main Scroll Narrative Content */}
      <main className="relative z-10">
        {/* SECTION 1: HERO (Frame 001–002) */}
        <section className="relative min-h-screen flex flex-col justify-between px-6 sm:px-10 lg:px-16 pt-28 pb-10">
          <div />

          <motion.div
            style={{ opacity: heroOpacity, y: heroY }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-4xl mx-auto text-center -mt-12 sm:-mt-20 space-y-6"
          >
            <h1
              className="text-4xl sm:text-6xl lg:text-[74px] leading-[1.03] font-normal tracking-[-0.02em] text-white"
              style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
            >
              Powering the <em className="italic font-normal">next</em>
              <br />
              <em className="italic font-normal">generation</em> of smart hiring.
            </h1>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href={primaryHref}
                className="group inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-white hover:bg-neutral-100 text-[#09090B] text-xs sm:text-[13px] font-semibold transition-all shadow-[0_6px_28px_rgba(255,255,255,0.2)]"
              >
                <span>{primaryLabel}</span>
                <CircleArrow dark />
              </Link>
              <a
                href="#platform"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] backdrop-blur-md border border-white/[0.14] text-white text-xs sm:text-[13px] font-medium transition-colors"
              >
                <span>Learn More</span>
              </a>
            </div>
          </motion.div>

          {/* Bottom-Left Scroll Cue & Bottom-Right Editorial Blurb */}
          <motion.div
            style={{ opacity: heroOpacity }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 w-full max-w-[1440px] mx-auto"
          >
            <a
              href="#platform"
              className="inline-flex items-center gap-2 text-[11px] font-medium text-white/65 hover:text-white transition-colors"
            >
              <span>Scroll down</span>
              <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
            </a>

            <p className="max-w-[300px] text-xs sm:text-[13px] text-white/80 leading-relaxed sm:text-left">
              We help modern talent teams screen faster through AI resume matching,
              live coding sandboxes, structured interview playbooks, and automated
              onboarding.
            </p>
          </motion.div>
        </section>

        {/* SECTION 2: EDITORIAL MANIFESTO (Frame 003–004) */}
        <section
          id="platform"
          className="relative min-h-[92vh] flex items-center px-6 sm:px-10 lg:px-16 py-24"
        >
          <div className="max-w-[1380px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 items-center gap-12">
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="space-y-4">
                <p className="text-[10px] font-semibold tracking-[0.22em] uppercase text-white/60">
                  OUR PLATFORM
                </p>
                <div className="h-px w-full bg-white/15" />
              </div>

              <h2
                className="text-3xl sm:text-4xl lg:text-[44px] leading-[1.15] font-normal tracking-[-0.015em] text-white/95"
                style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
              >
                We engineer clarity for every stage of modern recruitment. From
                parsing unstructured resumes and verifying live code to calibrating
                structured interviews and onboarding hires, we connect teams with
                the talent that matters most.
              </h2>

              <p className="text-xs sm:text-sm text-white/70 leading-relaxed max-w-lg">
                Designed as a unified, RBAC-enforced platform for Candidates,
                Recruiters, Interviewers, Hiring Managers, and HR Operations—replacing
                fragmented spreadsheets and manual screening with a single auditable
                hiring lifecycle.
              </p>

              {/* Concise 3-Pillar Platform Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-3.5 space-y-1">
                  <span className="text-[10px] font-mono text-white/50">01 / DISCOVER</span>
                  <p className="text-xs font-semibold text-white">ATS Fit &amp; Career Pathing</p>
                  <p className="text-[11px] text-white/60 leading-relaxed">
                    Skill alias normalization, JD drafting, and candidate-facing gap coaching before apply.
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-3.5 space-y-1">
                  <span className="text-[10px] font-mono text-white/50">02 / EVALUATE</span>
                  <p className="text-xs font-semibold text-white">Sandbox &amp; Proctoring</p>
                  <p className="text-[11px] text-white/60 leading-relaxed">
                    Isolated JS test runner, system design blueprints, voice probes, and Tier A–D badges.
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-3.5 space-y-1">
                  <span className="text-[10px] font-mono text-white/50">03 / CLOSE</span>
                  <p className="text-xs font-semibold text-white">Offers &amp; Onboarding</p>
                  <p className="text-[11px] text-white/60 leading-relaxed">
                    Market salary benchmarks, counter-offer risk AI, and automated document approvals.
                  </p>
                </div>
              </div>

              {/* End-to-End Lifecycle Strip */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-white/65">
                {[
                  'Resume Parsing',
                  'ATS Fit Check',
                  'Coding Sandbox',
                  'Playbook Scorecard',
                  'Salary Benchmark',
                  'Onboarding',
                ].map((stage, idx, arr) => (
                  <React.Fragment key={stage}>
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.09] text-white/80">
                      {stage}
                    </span>
                    {idx < arr.length - 1 && (
                      <span aria-hidden="true" className="text-white/30">
                        &rarr;
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10">
                <div>
                  <p
                    className="text-2xl sm:text-3xl text-white"
                    style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
                  >
                    6 Portals
                  </p>
                  <p className="text-[11px] text-white/55 mt-0.5">
                    Role-isolated workspaces
                  </p>
                </div>
                <div>
                  <p
                    className="text-2xl sm:text-3xl text-white"
                    style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
                  >
                    &lt; 60s
                  </p>
                  <p className="text-[11px] text-white/55 mt-0.5">
                    ATS screening &amp; fit check
                  </p>
                </div>
                <div>
                  <p
                    className="text-2xl sm:text-3xl text-white"
                    style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
                  >
                    Live
                  </p>
                  <p className="text-[11px] text-white/55 mt-0.5">
                    WebSocket pipeline sync
                  </p>
                </div>
              </div>
            </motion.div>
            <div className="lg:col-span-6" aria-hidden="true" />
          </div>
        </section>

        {/* SECTION 3: STAGGERED PARALLAX CAPABILITIES GRID (Frame 005–006) */}
        <section
          id="capabilities"
          className="relative py-28 px-6 sm:px-10 lg:px-16"
        >
          <div className="max-w-[1380px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Sticky Left Heading Column */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 lg:sticky lg:top-32 space-y-6"
            >
              <p className="text-[10px] font-semibold tracking-[0.22em] uppercase text-white/60">
                CAPABILITIES
              </p>

              <h2
                className="text-4xl sm:text-5xl lg:text-[56px] leading-[1.06] font-normal tracking-[-0.02em] text-white"
                style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
              >
                <em className="italic font-normal">Trusted</em> Architecture for
                Modern Hiring Teams.
              </h2>

              <p className="text-xs sm:text-sm text-white/70 leading-relaxed max-w-md">
                We partner with fast-moving engineering, HR, and executive teams
                scaling precision recruiting. Whether running your first open
                requisition or automating global talent pipelines, every decision is
                backed by auditable AI intelligence.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <Link
                  href="/careers"
                  className="group inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-white hover:bg-neutral-100 text-[#09090B] text-xs font-semibold transition-all shadow-[0_6px_26px_rgba(255,255,255,0.16)]"
                >
                  <span>Explore Open Roles</span>
                  <CircleArrow dark />
                </Link>
              </div>
            </motion.div>

            {/* Staggered Two-Column Parallax Frosted Tiles */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <motion.div style={{ y: colLeftY }} className="space-y-4 sm:space-y-5">
                {CAPABILITY_CARDS.filter((c) => c.col === 'left').map((card, i) => {
                  const Icon = card.icon;
                  return (
                    <motion.div
                      key={card.id}
                      initial={{ opacity: 0, y: 24 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.55, delay: i * 0.08 }}
                      className="group rounded-2xl bg-[#0B0C10]/75 hover:bg-[#111319]/85 backdrop-blur-xl border border-white/[0.09] hover:border-white/25 p-6 min-h-[200px] flex flex-col justify-between transition-all duration-300 shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-white/90 group-hover:scale-105 transition-transform">
                          <Icon className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                        <span className="text-[10px] tracking-wider uppercase text-white/50">
                          {card.tag}
                        </span>
                      </div>
                      <div className="space-y-1.5 pt-6">
                        <h3
                          className="text-2xl text-white font-normal tracking-tight"
                          style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
                        >
                          {card.title}
                        </h3>
                        <p className="text-xs text-white/65 leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>

              <motion.div style={{ y: colRightY }} className="space-y-4 sm:space-y-5 sm:mt-14">
                {CAPABILITY_CARDS.filter((c) => c.col === 'right').map((card, i) => {
                  const Icon = card.icon;
                  return (
                    <motion.div
                      key={card.id}
                      initial={{ opacity: 0, y: 24 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.55, delay: i * 0.08 }}
                      className="group rounded-2xl bg-[#0B0C10]/75 hover:bg-[#111319]/85 backdrop-blur-xl border border-white/[0.09] hover:border-white/25 p-6 min-h-[200px] flex flex-col justify-between transition-all duration-300 shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-white/90 group-hover:scale-105 transition-transform">
                          <Icon className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                        <span className="text-[10px] tracking-wider uppercase text-white/50">
                          {card.tag}
                        </span>
                      </div>
                      <div className="space-y-1.5 pt-6">
                        <h3
                          className="text-2xl text-white font-normal tracking-tight"
                          style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
                        >
                          {card.title}
                        </h3>
                        <p className="text-xs text-white/65 leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </div>
          </div>
        </section>

        {/* SECTION 4: INTERACTIVE ROLE WORKSPACES PREVIEW */}
        <section id="workflows" className="relative py-24 px-6 sm:px-10 lg:px-16">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-[1160px] mx-auto rounded-3xl bg-[#090A0D]/78 backdrop-blur-2xl border border-white/[0.1] p-6 sm:p-10 space-y-8 shadow-[0_24px_80px_rgba(0,0,0,0.6)]"
          >
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.22em] uppercase text-white/55">
                  ROLE ECOSYSTEM
                </p>
                <h2
                  className="text-3xl sm:text-4xl text-white font-normal mt-2"
                  style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
                >
                  Purpose-built portals for <em className="italic">every</em> stakeholder.
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {ROLE_PREVIEWS.map((r, idx) => {
                  const Icon = r.icon;
                  const active = idx === activeRoleIdx;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRoleIdx(idx)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-all ${
                        active
                          ? 'bg-white text-[#09090B]'
                          : 'bg-white/[0.06] text-white/75 hover:bg-white/[0.12] hover:text-white border border-white/[0.08]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.7} />
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-white/80">
                  <Sparkles className="w-3 h-3" />
                  {activeRole.label} Workspace
                </span>
                <h3
                  className="text-2xl sm:text-3xl text-white font-normal leading-snug"
                  style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
                >
                  {activeRole.headline}
                </h3>
                <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
                  {activeRole.summary}
                </p>
                <div className="pt-2">
                  <Link
                    href={user ? getDashboardRouteForRole(user.role) : activeRole.ctaHref}
                    className="group inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-neutral-100 text-[#09090B] text-xs font-semibold transition-all"
                  >
                    <span>{user ? 'Open Dashboard' : activeRole.ctaLabel}</span>
                    <CircleArrow dark />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-2.5">
                {activeRole.highlights.map((item, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-start gap-3 text-xs text-white/85"
                  >
                    <span className="w-5 h-5 rounded-full bg-white/10 text-white text-[10px] font-mono flex items-center justify-center shrink-0 mt-0.5">
                      0{i + 1}
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </section>

        {/* SECTION 5: CLOSING VORTEX CTA & GLASS FOOTER (Frame 007–009) */}
        <section
          id="contact"
          className="relative min-h-[82vh] flex flex-col justify-between pt-24"
        >
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 flex flex-col items-center justify-center text-center px-6 py-24 space-y-6"
          >
            <h2
              className="text-4xl sm:text-6xl lg:text-[68px] leading-[1.05] font-normal tracking-[-0.02em] text-white max-w-3xl"
              style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
            >
              Ready to <em className="italic font-normal">elevate</em> your
              <br />
              hiring pipeline?
            </h2>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href={primaryHref}
                className="group inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-white hover:bg-neutral-100 text-[#09090B] text-xs sm:text-[13px] font-semibold transition-all shadow-[0_10px_35px_rgba(255,255,255,0.22)]"
              >
                <span>{primaryLabel}</span>
                <CircleArrow dark />
              </Link>
            </div>
          </motion.div>

          {/* Frosted Glass Footer Matching Frame 008–009 */}
          <footer className="border-t border-white/10 bg-black/50 backdrop-blur-2xl px-6 sm:px-10 lg:px-16 py-10">
            <div className="max-w-[1380px] mx-auto space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="space-y-1.5">
                  <p
                    className="text-xl sm:text-2xl text-white font-normal"
                    style={{ fontFamily: 'var(--font-editorial-serif), Georgia, serif' }}
                  >
                    Intelligent recruitment starts today.
                  </p>
                  <p className="text-xs text-white/55">
                    AI Smart Recruitment · Enterprise Talent Automation Suite
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-5 text-xs text-white/75">
                  <Link href="/login" className="hover:text-white transition-colors">
                    Sign In
                  </Link>
                  <Link href="/register" className="hover:text-white transition-colors">
                    Create Account
                  </Link>
                </div>
              </div>

              <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-white/45">
                <span>&copy; 2026 AI Smart Recruitment. All rights reserved.</span>
                <span>End-to-End ATS · Coding Sandbox · Playbooks · Onboarding</span>
              </div>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
