'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Sparkles,
  DollarSign,
  Briefcase,
  Calendar,
  Building2,
  Award,
  CheckCircle2,
  TrendingUp,
  FileText,
  Copy,
  Check,
  Send,
  Loader2,
  Printer,
  Sliders,
  ShieldCheck,
  Clock,
  Heart,
  Laptop,
  GraduationCap,
  MapPin,
  UserCheck,
  AlertCircle,
  HelpCircle,
  Percent,
  Activity,
  ShieldAlert,
  Zap,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ThumbsUp,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  Job,
  CompensationBenchmarkResponse,
  CompensationTierDetails,
  CompensationTierType,
  OfferPackage,
  AcceptanceRiskReport,
  OptimizationLever,
} from '@/types';

interface OfferGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateId: string;
  candidateName?: string;
  initialJobId?: string;
  jobId?: string;
  applicationId?: string;
  jobs?: Job[];
  onOfferExtended?: (offerPackage: OfferPackage) => void;
}

export default function OfferGeneratorModal({
  isOpen,
  onClose,
  candidateId,
  candidateName,
  initialJobId,
  jobId,
  applicationId,
  jobs = [],
  onOfferExtended,
}: OfferGeneratorModalProps) {
  const { user } = useAuth();
  const effectiveInitialJobId = jobId || initialJobId || '';
  const [selectedJobId, setSelectedJobId] = useState<string>(effectiveInitialJobId);
  const [loading, setLoading] = useState<boolean>(false);
  const [extending, setExtending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Benchmark & Offer State
  const [benchmark, setBenchmark] = useState<CompensationBenchmarkResponse | null>(null);
  const [selectedTier, setSelectedTier] = useState<CompensationTierType>('COMPETITIVE');
  const [generatedOffer, setGeneratedOffer] = useState<OfferPackage | null>(null);

  // Risk Analysis State
  const [riskReport, setRiskReport] = useState<AcceptanceRiskReport | null>(null);
  const [loadingRisk, setLoadingRisk] = useState<boolean>(false);
  const [isRiskExpanded, setIsRiskExpanded] = useState<boolean>(true);

  // Custom compensation inputs
  const [customBase, setCustomBase] = useState<number>(140000);
  const [customBonusPct, setCustomBonusPct] = useState<number>(15);
  const [customSignOn, setCustomSignOn] = useState<number>(10000);
  const [customEquity, setCustomEquity] = useState<number>(60000);
  const [customEquitySchedule, setCustomEquitySchedule] = useState<string>(
    '4-Year Standard Vesting (25% 1-year cliff, monthly thereafter)'
  );

  // Form parameters
  const [startDate, setStartDate] = useState<string>('');
  const [expirationDate, setExpirationDate] = useState<string>('');
  const [reportingManager, setReportingManager] = useState<string>('Sarah Jenkins');
  const [managerTitle, setManagerTitle] = useState<string>('VP of Engineering');
  const [workModel, setWorkModel] = useState<'REMOTE' | 'HYBRID' | 'ON_SITE'>('REMOTE');
  const [officeLocation, setOfficeLocation] = useState<string>('San Francisco, CA HQ');
  const [customNotes, setCustomNotes] = useState<string>('');
  const [sendEmail, setSendEmail] = useState<boolean>(true);
  const [recruiterName, setRecruiterName] = useState<string>(
    user ? `${user.firstName} ${user.lastName}`.trim() : 'Talent Acquisition Team'
  );

  useEffect(() => {
    if (user) {
      setRecruiterName(`${user.firstName} ${user.lastName}`.trim() || 'Talent Acquisition Team');
    }
  }, [user]);

  // UI View Tabs
  const [activeTab, setActiveTab] = useState<'preview' | 'markdown' | 'breakdown'>('preview');
  const [copiedLetter, setCopiedLetter] = useState<boolean>(false);

  // Initialize dates
  useEffect(() => {
    const today = new Date();
    const defaultStart = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
    const defaultExpiry = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

    setStartDate(defaultStart.toISOString().split('T')[0]);
    setExpirationDate(defaultExpiry.toISOString().split('T')[0]);
  }, []);

  // Update selectedJobId if props change
  useEffect(() => {
    if (effectiveInitialJobId) {
      setSelectedJobId(effectiveInitialJobId);
    } else if (jobs.length > 0 && !selectedJobId) {
      setSelectedJobId(jobs[0].id);
    }
  }, [effectiveInitialJobId, jobs]);

  // Load benchmark when modal opens or job changes
  useEffect(() => {
    if (isOpen && candidateId) {
      loadBenchmark();
    }
  }, [isOpen, candidateId, selectedJobId]);

  const loadBenchmark = async () => {
    try {
      setLoading(true);
      setError(null);
      setSuccessMessage(null);

      const res = await api.calculateCompensationBenchmark({
        candidateId,
        jobId: selectedJobId || undefined,
        applicationId: applicationId || undefined,
      });

      setBenchmark(res);
      if (!selectedJobId && res.job?.id) {
        setSelectedJobId(res.job.id);
      }

      // Pre-fill custom fields with competitive defaults
      if (res.tiers?.competitive) {
        setCustomBase(res.tiers.competitive.baseSalary);
        setCustomBonusPct(res.tiers.competitive.bonusPercentage);
        setCustomSignOn(res.tiers.competitive.signingBonus);
        setCustomEquity(res.tiers.competitive.equityValue);
      }

      if (res.job.location) {
        setOfficeLocation(res.job.location);
      }

      // Generate initial offer letter and analyze risk concurrently
      await Promise.all([
        generateLetterForTier('COMPETITIVE', res),
        loadRiskAnalysis('COMPETITIVE', res),
      ]);
    } catch (err: any) {
      console.error('Failed to load compensation benchmark:', err);
      setError(err.message || 'Failed to calculate compensation benchmark');
    } finally {
      setLoading(false);
    }
  };

  const generateLetterForTier = async (
    tier: CompensationTierType,
    currentBenchmark = benchmark,
    customOverride?: {
      baseSalary?: number;
      bonusPercentage?: number;
      signingBonus?: number;
      equityValue?: number;
      equityVestingSchedule?: string;
    },
    modelOverride?: 'REMOTE' | 'HYBRID' | 'ON_SITE'
  ) => {
    try {
      setError(null);
      const isCustom = tier === 'CUSTOM' || !!customOverride;

      const payload = {
        candidateId,
        jobId: selectedJobId || currentBenchmark?.job?.id,
        applicationId: applicationId || currentBenchmark?.applicationId,
        tier,
        customCompensation: isCustom
          ? {
              baseSalary: customOverride?.baseSalary ?? customBase,
              bonusPercentage: customOverride?.bonusPercentage ?? customBonusPct,
              signingBonus: customOverride?.signingBonus ?? customSignOn,
              equityValue: customOverride?.equityValue ?? customEquity,
              equitySharesOrUnits: `${Math.round((customOverride?.equityValue ?? customEquity) / 25).toLocaleString()} Options / RSUs`,
              equityVestingSchedule: customOverride?.equityVestingSchedule ?? customEquitySchedule,
            }
          : undefined,
        startDate,
        expirationDate,
        reportingManager,
        managerTitle,
        workModel: modelOverride || workModel,
        officeLocation,
      };

      const offerRes = await api.generateOffer(payload);
      setGeneratedOffer(offerRes);
    } catch (err: any) {
      console.error('Failed to generate offer letter:', err);
      setError(err.message || 'Failed to generate offer letter');
    }
  };

  const loadRiskAnalysis = async (
    tier: CompensationTierType = selectedTier,
    currentBenchmark = benchmark,
    customOverride?: {
      baseSalary?: number;
      bonusPercentage?: number;
      signingBonus?: number;
      equityValue?: number;
      equityVestingSchedule?: string;
    },
    modelOverride?: 'REMOTE' | 'HYBRID' | 'ON_SITE'
  ) => {
    try {
      setLoadingRisk(true);
      const isCustom = tier === 'CUSTOM' || !!customOverride;

      const res = await api.analyzeOfferRisk({
        candidateId,
        jobId: selectedJobId || currentBenchmark?.job?.id,
        applicationId: applicationId || currentBenchmark?.applicationId,
        tier,
        customCompensation: isCustom
          ? {
              baseSalary: customOverride?.baseSalary ?? customBase,
              bonusPercentage: customOverride?.bonusPercentage ?? customBonusPct,
              signingBonus: customOverride?.signingBonus ?? customSignOn,
              equityValue: customOverride?.equityValue ?? customEquity,
              equitySharesOrUnits: `${Math.round((customOverride?.equityValue ?? customEquity) / 25).toLocaleString()} Options / RSUs`,
              equityVestingSchedule: customOverride?.equityVestingSchedule ?? customEquitySchedule,
            }
          : undefined,
        workModel: modelOverride || workModel,
        expirationDate,
      });

      setRiskReport(res);
    } catch (err: any) {
      console.error('Failed to analyze offer risk:', err);
    } finally {
      setLoadingRisk(false);
    }
  };

  const handleTierChange = async (tier: CompensationTierType) => {
    setSelectedTier(tier);
    await Promise.all([
      generateLetterForTier(tier),
      loadRiskAnalysis(tier),
    ]);
  };

  const handleRegenerate = async () => {
    await Promise.all([
      generateLetterForTier(selectedTier),
      loadRiskAnalysis(selectedTier),
    ]);
  };

  const handleApplyLever = async (lever: OptimizationLever) => {
    const { suggestedPatch } = lever;
    let nextBase = customBase;
    let nextBonus = customBonusPct;
    let nextSignOn = customSignOn;
    let nextEquity = customEquity;
    let nextModel = workModel;

    if (suggestedPatch.baseSalary !== undefined) {
      nextBase = suggestedPatch.baseSalary;
      setCustomBase(suggestedPatch.baseSalary);
    }
    if (suggestedPatch.signingBonus !== undefined) {
      nextSignOn = suggestedPatch.signingBonus;
      setCustomSignOn(suggestedPatch.signingBonus);
    }
    if (suggestedPatch.bonusPercentage !== undefined) {
      nextBonus = suggestedPatch.bonusPercentage;
      setCustomBonusPct(suggestedPatch.bonusPercentage);
    }
    if (suggestedPatch.equityValue !== undefined) {
      nextEquity = suggestedPatch.equityValue;
      setCustomEquity(suggestedPatch.equityValue);
    }
    if (suggestedPatch.workModel !== undefined) {
      nextModel = suggestedPatch.workModel;
      setWorkModel(suggestedPatch.workModel);
    }

    setSelectedTier('CUSTOM');

    const customPayload = {
      baseSalary: nextBase,
      bonusPercentage: nextBonus,
      signingBonus: nextSignOn,
      equityValue: nextEquity,
      equityVestingSchedule: customEquitySchedule,
    };

    await Promise.all([
      generateLetterForTier('CUSTOM', benchmark, customPayload, nextModel),
      loadRiskAnalysis('CUSTOM', benchmark, customPayload, nextModel),
    ]);
  };

  const handleExtendOffer = async () => {
    if (!generatedOffer) return;
    const targetAppId = applicationId || generatedOffer.applicationId || benchmark?.applicationId;
    const targetJobId = selectedJobId || generatedOffer.job?.id || benchmark?.job?.id;

    if (!targetAppId && (!candidateId || !targetJobId)) {
      setError('Cannot extend offer: Please select a target job position first.');
      return;
    }

    try {
      setExtending(true);
      setError(null);

      await api.extendOffer({
        ...(targetAppId ? { applicationId: targetAppId } : {}),
        candidateId,
        jobId: targetJobId,
        offerDetails: generatedOffer,
        notes: customNotes || `Formal offer extended at ${selectedTier} tier.`,
        sendEmail,
        recruiterName,
      });

      setSuccessMessage(
        sendEmail
          ? '🎉 Offer extended & notification dispatched to candidate! Moved to OFFERED status.'
          : '🎉 Offer successfully extended! Candidate moved to OFFERED status.'
      );
      if (onOfferExtended) {
        onOfferExtended(generatedOffer);
      }

      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      console.error('Failed to extend offer:', err);
      setError(err.message || 'Failed to extend offer');
    } finally {
      setExtending(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLetter(true);
    setTimeout(() => setCopiedLetter(false), 2000);
  };

  const activeCompensationDetails: CompensationTierDetails | null = useMemo(() => {
    if (!benchmark) return null;
    if (selectedTier === 'CONSERVATIVE') return benchmark.tiers.conservative;
    if (selectedTier === 'AGGRESSIVE') return benchmark.tiers.aggressive;
    if (selectedTier === 'CUSTOM') {
      const bonusAmount = Math.round(customBase * (customBonusPct / 100));
      return {
        tier: 'COMPETITIVE',
        label: 'Custom Tailored Package',
        description: 'Custom parameters specified by the hiring team.',
        baseSalary: customBase,
        currency: benchmark.job.currency,
        bonusPercentage: customBonusPct,
        targetBonusAmount: bonusAmount,
        signingBonus: customSignOn,
        equityValue: customEquity,
        equitySharesOrUnits: `${Math.round(customEquity / 25).toLocaleString()} Options / RSUs`,
        equityVestingSchedule: customEquitySchedule,
        totalFirstYearTargetCash: customBase + bonusAmount + customSignOn,
        totalFourYearPackageValue: (customBase + bonusAmount) * 4 + customSignOn + customEquity,
        benefits: benchmark.tiers.competitive.benefits,
      };
    }
    return benchmark.tiers.competitive;
  }, [
    benchmark,
    selectedTier,
    customBase,
    customBonusPct,
    customSignOn,
    customEquity,
    customEquitySchedule,
  ]);

  if (!isOpen) return null;

  const formatMoney = (amount: number, curr = 'USD') => {
    return `${curr === 'USD' ? '$' : curr + ' '}${amount?.toLocaleString()}`;
  };

  const getRiskLevelBadge = (level?: string) => {
    switch (level) {
      case 'LOW':
        return {
          bg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
          indicator: 'bg-emerald-500',
          label: 'Low Risk — High Acceptance Likelihood',
          barColor: 'from-emerald-500 to-teal-400',
        };
      case 'MODERATE':
        return {
          bg: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
          indicator: 'bg-blue-500',
          label: 'Moderate Risk — Competitive Offer',
          barColor: 'from-blue-500 to-cyan-400',
        };
      case 'HIGH':
        return {
          bg: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
          indicator: 'bg-amber-500',
          label: 'High Risk — Vulnerable to Counter-Offers',
          barColor: 'from-amber-500 to-orange-400',
        };
      case 'CRITICAL':
      default:
        return {
          bg: 'bg-rose-500/10 border-rose-500/30 text-rose-400',
          indicator: 'bg-rose-500',
          label: 'Critical Risk — Significant Rejection Risk',
          barColor: 'from-rose-500 to-red-500',
        };
    }
  };

  const getPillarStatusBadge = (status?: string) => {
    switch (status) {
      case 'OPTIMAL':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
      case 'COMPETITIVE':
        return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
      case 'VULNERABLE':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      case 'DEFICIENT':
      default:
        return 'bg-rose-500/20 text-rose-300 border-rose-500/30';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-6xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-slate-100">

        {/* TOP HEADER */}
        <div className="p-6 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-lg shadow-indigo-500/20 text-white">
              <DollarSign className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white">
                  Executive Offer & Compensation Package Generator
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  AI Market Calibrated
                </span>
              </div>
              <p className="text-sm text-slate-400 mt-0.5">
                Dynamic salary benchmarking, total rewards modeling, and automated executive offer letters.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => window.print()}
              title="Print / Save PDF"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium border border-slate-700 transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* CANDIDATE & REQUISITION CONTEXT BAR */}
        <div className="px-6 py-3.5 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Candidate:</span>
              <span className="font-semibold text-white text-sm">
                {candidateName || benchmark?.candidate?.name || 'Selected Candidate'}
              </span>
              {benchmark?.candidate?.score && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                  {benchmark.candidate.score}/100 Fit
                </span>
              )}
            </div>

            <div className="h-4 w-px bg-slate-700" />

            <div className="flex items-center gap-2">
              <span className="text-slate-400">Position Requisition:</span>
              {jobs.length > 0 && !applicationId ? (
                <select
                  value={selectedJobId || benchmark?.job?.id || ''}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({j.level} • {j.department})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-medium text-slate-200">
                  {benchmark?.job?.title || 'Target Role'} ({benchmark?.job?.level || 'Senior'})
                </span>
              )}
            </div>

            {benchmark?.job?.salary_min && benchmark?.job?.salary_max && (
              <>
                <div className="h-4 w-px bg-slate-700" />
                <div className="flex items-center gap-1.5 text-slate-300">
                  <span className="text-slate-400">Requisition Band:</span>
                  <span className="font-medium text-indigo-300">
                    ${benchmark.job.salary_min.toLocaleString()} - ${benchmark.job.salary_max.toLocaleString()} {benchmark.job.currency}
                  </span>
                </div>
              </>
            )}
          </div>

          {benchmark?.marketContext && (
            <div className="flex items-center gap-3">
              <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                Multiplier: {benchmark.marketContext.scoreMultiplier}x
              </span>
              <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                {benchmark.marketContext.marketPercentileEstimate}
              </span>
            </div>
          )}
        </div>

        {/* NOTIFICATIONS & ERRORS */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-950/60 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200 text-xs">
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <p className="flex-1">{error}</p>
          </div>
        )}

        {successMessage && (
          <div className="mx-6 mt-4 p-3 bg-emerald-950/60 border border-emerald-500/50 rounded-xl flex items-center gap-3 text-emerald-200 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <p className="flex-1 font-medium">{successMessage}</p>
          </div>
        )}

        {/* BODY CONTENT */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {loading && !benchmark ? (
            <div className="py-24 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
              <p className="text-sm font-medium text-slate-400">
                Analyzing market salary bands & computing candidate compensation package...
              </p>
            </div>
          ) : (
            <>
              {/* SECTION 1: COMPENSATION BENCHMARK TIERS */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-indigo-400" />
                    <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider">
                      1. Select Compensation Package Tier
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400">
                    Click any tier to auto-calibrate total rewards and update the formal offer letter.
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {/* CONSERVATIVE TIER */}
                  {benchmark?.tiers?.conservative && (
                    <div
                      onClick={() => handleTierChange('CONSERVATIVE')}
                      className={`relative p-4 rounded-xl border cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                        selectedTier === 'CONSERVATIVE'
                          ? 'bg-gradient-to-b from-slate-800 to-slate-800/90 border-slate-500 ring-2 ring-slate-400/30 shadow-lg'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-800/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                            Conservative
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                            25th-40th %ile
                          </span>
                        </div>

                        <div className="text-2xl font-extrabold text-white mb-1">
                          {formatMoney(benchmark.tiers.conservative.baseSalary, benchmark.job.currency)}
                        </div>
                        <p className="text-[11px] text-slate-400 mb-3">Annual Base Salary</p>

                        <div className="space-y-1.5 text-xs text-slate-300 border-t border-slate-800 pt-2.5">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Target Bonus:</span>
                            <span className="font-semibold">
                              {benchmark.tiers.conservative.bonusPercentage}% ($
                              {benchmark.tiers.conservative.targetBonusAmount.toLocaleString()})
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Sign-on Bonus:</span>
                            <span className="font-semibold text-slate-400">
                              {benchmark.tiers.conservative.signingBonus > 0
                                ? `$${benchmark.tiers.conservative.signingBonus.toLocaleString()}`
                                : '—'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">4yr Equity Value:</span>
                            <span className="font-semibold text-indigo-300">
                              ${benchmark.tiers.conservative.equityValue.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800/80">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400">1st Year Cash:</span>
                          <span className="font-bold text-emerald-400">
                            ${benchmark.tiers.conservative.totalFirstYearTargetCash.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* COMPETITIVE TIER (RECOMMENDED) */}
                  {benchmark?.tiers?.competitive && (
                    <div
                      onClick={() => handleTierChange('COMPETITIVE')}
                      className={`relative p-4 rounded-xl border cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                        selectedTier === 'COMPETITIVE'
                          ? 'bg-gradient-to-b from-indigo-950/60 to-slate-900 border-indigo-500 ring-2 ring-indigo-500/50 shadow-xl shadow-indigo-500/10'
                          : 'bg-slate-900/60 border-slate-800 hover:border-indigo-500/50 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold shadow flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5" />
                        RECOMMENDED
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
                            Competitive (Target)
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-900/40 text-indigo-300 border border-indigo-700/50">
                            50th-75th %ile
                          </span>
                        </div>

                        <div className="text-2xl font-extrabold text-white mb-1">
                          {formatMoney(benchmark.tiers.competitive.baseSalary, benchmark.job.currency)}
                        </div>
                        <p className="text-[11px] text-slate-400 mb-3">Annual Base Salary</p>

                        <div className="space-y-1.5 text-xs text-slate-300 border-t border-slate-800 pt-2.5">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Target Bonus:</span>
                            <span className="font-semibold text-indigo-200">
                              {benchmark.tiers.competitive.bonusPercentage}% ($
                              {benchmark.tiers.competitive.targetBonusAmount.toLocaleString()})
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Sign-on Bonus:</span>
                            <span className="font-semibold text-emerald-400">
                              ${benchmark.tiers.competitive.signingBonus.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">4yr Equity Value:</span>
                            <span className="font-semibold text-indigo-300">
                              ${benchmark.tiers.competitive.equityValue.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800/80">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400">1st Year Cash:</span>
                          <span className="font-bold text-emerald-400">
                            ${benchmark.tiers.competitive.totalFirstYearTargetCash.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* AGGRESSIVE TIER */}
                  {benchmark?.tiers?.aggressive && (
                    <div
                      onClick={() => handleTierChange('AGGRESSIVE')}
                      className={`relative p-4 rounded-xl border cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                        selectedTier === 'AGGRESSIVE'
                          ? 'bg-gradient-to-b from-purple-950/60 to-slate-900 border-purple-500 ring-2 ring-purple-500/50 shadow-xl shadow-purple-500/10'
                          : 'bg-slate-900/60 border-slate-800 hover:border-purple-500/50 hover:bg-slate-800/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-purple-300 uppercase tracking-wider">
                            Aggressive (Top-Tier)
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-purple-900/40 text-purple-300 border border-purple-700/50">
                            80th-95th %ile
                          </span>
                        </div>

                        <div className="text-2xl font-extrabold text-white mb-1">
                          {formatMoney(benchmark.tiers.aggressive.baseSalary, benchmark.job.currency)}
                        </div>
                        <p className="text-[11px] text-slate-400 mb-3">Annual Base Salary</p>

                        <div className="space-y-1.5 text-xs text-slate-300 border-t border-slate-800 pt-2.5">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Target Bonus:</span>
                            <span className="font-semibold text-purple-200">
                              {benchmark.tiers.aggressive.bonusPercentage}% ($
                              {benchmark.tiers.aggressive.targetBonusAmount.toLocaleString()})
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Sign-on Bonus:</span>
                            <span className="font-semibold text-emerald-400">
                              ${benchmark.tiers.aggressive.signingBonus.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">4yr Equity Value:</span>
                            <span className="font-semibold text-purple-300">
                              ${benchmark.tiers.aggressive.equityValue.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800/80">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400">1st Year Cash:</span>
                          <span className="font-bold text-emerald-400">
                            ${benchmark.tiers.aggressive.totalFirstYearTargetCash.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* CUSTOM TIER */}
                  <div
                    onClick={() => handleTierChange('CUSTOM')}
                    className={`relative p-4 rounded-xl border cursor-pointer transition-all duration-200 flex flex-col justify-between ${
                      selectedTier === 'CUSTOM'
                        ? 'bg-gradient-to-b from-amber-950/40 to-slate-900 border-amber-500 ring-2 ring-amber-500/50 shadow-lg'
                        : 'bg-slate-900/60 border-slate-800 hover:border-amber-500/50 hover:bg-slate-800/80'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1">
                          <Sliders className="w-3.5 h-3.5" />
                          Custom Package
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-900/40 text-amber-300 border border-amber-700/50">
                          Tailored
                        </span>
                      </div>

                      <div className="text-2xl font-extrabold text-white mb-1">
                        {formatMoney(customBase, benchmark?.job?.currency || 'USD')}
                      </div>
                      <p className="text-[11px] text-slate-400 mb-3">Custom Base Salary</p>

                      <div className="space-y-1.5 text-xs text-slate-300 border-t border-slate-800 pt-2.5">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Bonus:</span>
                          <span className="font-semibold">
                            {customBonusPct}% (${Math.round(customBase * (customBonusPct / 100)).toLocaleString()})
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Sign-on:</span>
                          <span className="font-semibold text-emerald-400">
                            ${customSignOn.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Equity:</span>
                          <span className="font-semibold text-amber-300">
                            ${customEquity.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400">1st Year Cash:</span>
                        <span className="font-bold text-emerald-400">
                          ${(customBase + Math.round(customBase * (customBonusPct / 100)) + customSignOn).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* CUSTOM CONTROLS DRAWER (EXPANDS WHEN CUSTOM SELECTED) */}
              {selectedTier === 'CUSTOM' && (
                <div className="p-4 bg-slate-950/70 border border-amber-500/30 rounded-xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5" />
                      Adjust Custom Compensation Parameters
                    </h4>
                    <button
                      onClick={handleRegenerate}
                      className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-medium border border-amber-500/40 transition"
                    >
                      Update Offer Letter
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    <div>
                      <label className="text-slate-400 block mb-1">Base Salary ($)</label>
                      <input
                        type="number"
                        value={customBase}
                        onChange={(e) => setCustomBase(Number(e.target.value))}
                        step="5000"
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-slate-400 block mb-1">Target Bonus (%)</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min="0"
                          max="40"
                          step="1"
                          value={customBonusPct}
                          onChange={(e) => setCustomBonusPct(Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                        <span className="font-bold text-white w-10 text-right">{customBonusPct}%</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-400 block mb-1">Signing Bonus ($)</label>
                      <input
                        type="number"
                        value={customSignOn}
                        onChange={(e) => setCustomSignOn(Number(e.target.value))}
                        step="2500"
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-slate-400 block mb-1">4-Year Equity Value ($)</label>
                      <input
                        type="number"
                        value={customEquity}
                        onChange={(e) => setCustomEquity(Number(e.target.value))}
                        step="10000"
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 2: OFFER REQUISITION & TERMS FORM */}
              <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-xl space-y-4">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    2. Terms of Employment & Reporting Structure
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                  <div>
                    <label className="flex items-center gap-1 text-slate-400 mb-1">
                      <Calendar className="w-3 h-3 text-indigo-400" />
                      Target Start Date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1 text-slate-400 mb-1">
                      <Clock className="w-3 h-3 text-indigo-400" />
                      Offer Expiration Date
                    </label>
                    <input
                      type="date"
                      value={expirationDate}
                      onChange={(e) => setExpirationDate(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1 text-slate-400 mb-1">
                      <UserCheck className="w-3 h-3 text-indigo-400" />
                      Reporting Manager
                    </label>
                    <input
                      type="text"
                      value={reportingManager}
                      onChange={(e) => setReportingManager(e.target.value)}
                      placeholder="e.g. Sarah Jenkins"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1 text-slate-400 mb-1">
                      <Briefcase className="w-3 h-3 text-indigo-400" />
                      Manager Title
                    </label>
                    <input
                      type="text"
                      value={managerTitle}
                      onChange={(e) => setManagerTitle(e.target.value)}
                      placeholder="e.g. VP of Engineering"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1 text-slate-400 mb-1">
                      <Laptop className="w-3 h-3 text-indigo-400" />
                      Work Model
                    </label>
                    <select
                      value={workModel}
                      onChange={(e) => setWorkModel(e.target.value as any)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                      <option value="REMOTE">Remote (Any Location)</option>
                      <option value="HYBRID">Hybrid (Flexible)</option>
                      <option value="ON_SITE">On-Site Office</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION 3: TOTAL REWARDS BREAKDOWN CARDS & BENEFITS */}
              {activeCompensationDetails && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* TOTAL REWARDS SUMMARY */}
                  <div className="p-4 bg-gradient-to-br from-slate-900 to-indigo-950/50 border border-indigo-500/30 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-indigo-400" />
                        Total Target Compensation
                      </h4>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-semibold">
                        {selectedTier}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-800">
                        <span className="text-slate-400">Annual Base Salary:</span>
                        <span className="font-bold text-white text-sm">
                          {formatMoney(activeCompensationDetails.baseSalary, activeCompensationDetails.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800">
                        <span className="text-slate-400">Target Incentive Bonus ({activeCompensationDetails.bonusPercentage}%):</span>
                        <span className="font-semibold text-slate-200">
                          {formatMoney(activeCompensationDetails.targetBonusAmount, activeCompensationDetails.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800">
                        <span className="text-slate-400">Sign-on Bonus:</span>
                        <span className="font-semibold text-emerald-400">
                          {activeCompensationDetails.signingBonus > 0
                            ? formatMoney(activeCompensationDetails.signingBonus, activeCompensationDetails.currency)
                            : '—'}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800">
                        <span className="text-slate-400">Annualized Equity (1/4th):</span>
                        <span className="font-semibold text-indigo-300">
                          {formatMoney(Math.round(activeCompensationDetails.equityValue / 4), activeCompensationDetails.currency)}/yr
                        </span>
                      </div>
                      <div className="flex justify-between pt-2">
                        <span className="text-slate-300 font-semibold">1st-Year Target Cash:</span>
                        <span className="font-extrabold text-emerald-400 text-base">
                          {formatMoney(activeCompensationDetails.totalFirstYearTargetCash, activeCompensationDetails.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span>4-Year Full Package Value:</span>
                        <span className="font-bold text-slate-200">
                          {formatMoney(activeCompensationDetails.totalFourYearPackageValue, activeCompensationDetails.currency)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* EQUITY & VESTING */}
                  <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl space-y-3">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-purple-400" />
                      Equity Grant & Vesting Structure
                    </h4>

                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Grant Sizing / Valuation:</span>
                        <span className="text-base font-extrabold text-purple-300">
                          {formatMoney(activeCompensationDetails.equityValue, activeCompensationDetails.currency)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Estimated Shares / Units:</span>
                        <span className="font-semibold text-slate-200">
                          {activeCompensationDetails.equitySharesOrUnits}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Vesting Schedule:</span>
                        <span className="text-slate-300 text-[11px] leading-relaxed block">
                          {activeCompensationDetails.equityVestingSchedule}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* BENEFITS & PERKS */}
                  <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl space-y-3">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Heart className="w-4 h-4 text-rose-400" />
                      Executive Benefits & Perks
                    </h4>

                    <div className="space-y-1.5 text-xs text-slate-300">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        <span>{activeCompensationDetails.benefits.healthCoverage}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <DollarSign className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                        <span>{activeCompensationDetails.benefits.retirementMatch}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                        <span>{activeCompensationDetails.benefits.ptoDays} Days Paid Time Off + Holidays</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Laptop className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
                        <span>${activeCompensationDetails.benefits.remoteStipend} Home Office / Tech Stipend</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                        <span>${activeCompensationDetails.benefits.learningBudget}/yr Learning & Growth Budget</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 3: PREDICTIVE ACCEPTANCE & COUNTER-OFFER RISK ANALYZER */}
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/80 shadow-lg">
                <div
                  onClick={() => setIsRiskExpanded(!isRiskExpanded)}
                  className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between cursor-pointer hover:bg-slate-800/80 transition select-none"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
                      <Activity className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                          3. Predictive Acceptance & Counter-Offer Risk Analyzer
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                          <Zap className="w-2.5 h-2.5 text-purple-400" />
                          5-Pillar Algorithm
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Real-time multivariate simulation of acceptance probability, compensation competitiveness, and counter-offer vulnerability.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {loadingRisk ? (
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs text-slate-300">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                        <span>Simulating Risk...</span>
                      </div>
                    ) : riskReport ? (
                      <div className="flex items-center gap-2">
                        <div className={`px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 ${getRiskLevelBadge(riskReport.riskLevel).bg}`}>
                          <span className={`w-2 h-2 rounded-full ${getRiskLevelBadge(riskReport.riskLevel).indicator}`} />
                          <span>{riskReport.overallProbability}% Acceptance Probability</span>
                        </div>
                        <span className="text-xs px-2 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300 font-medium">
                          {riskReport.riskLevel} Risk
                        </span>
                      </div>
                    ) : null}

                    <button
                      type="button"
                      className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                      aria-label="Toggle Risk Analyzer"
                    >
                      {isRiskExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {isRiskExpanded && (
                  <div className="p-5 space-y-6">
                    {loadingRisk && !riskReport ? (
                      <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-3">
                        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                        <span className="text-sm font-medium">Evaluating market benchmarks, candidate sentiment, and counter-offer vectors...</span>
                      </div>
                    ) : riskReport ? (
                      <>
                        {/* TOP SUMMARY CARDS */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {/* Card 1: Acceptance Gauge & Risk Tier */}
                          <div className={`p-4 rounded-xl border flex flex-col justify-between ${getRiskLevelBadge(riskReport.riskLevel).bg}`}>
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                                  Predicted Acceptance
                                </span>
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-900/60 border border-slate-700 text-slate-300">
                                  Confidence: {riskReport.confidenceScore}%
                                </span>
                              </div>
                              <div className="mt-3 flex items-baseline gap-2">
                                <span className="text-3xl font-extrabold text-white tracking-tight">
                                  {riskReport.overallProbability}%
                                </span>
                                <span className="text-xs text-slate-300 font-medium">
                                  Likelihood
                                </span>
                              </div>
                              <div className="w-full bg-slate-900/80 rounded-full h-2 mt-3 overflow-hidden border border-slate-800">
                                <div
                                  className={`h-full bg-gradient-to-r ${getRiskLevelBadge(riskReport.riskLevel).barColor} transition-all duration-500 rounded-full`}
                                  style={{ width: `${riskReport.overallProbability}%` }}
                                />
                              </div>
                            </div>
                            <div className="mt-3 pt-2.5 border-t border-slate-700/50 flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-200">Risk Tier:</span>
                              <span className="font-bold uppercase tracking-wider text-white">
                                {riskReport.riskLevel}
                              </span>
                            </div>
                          </div>

                          {/* Card 2: Executive Rationale & Summary */}
                          <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex flex-col justify-between md:col-span-2">
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                                  Predictive Rationale
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  Benchmark: {riskReport.benchmarkContext?.marketPercentile}th Percentile
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 leading-relaxed">
                                {riskReport.summaryRationale}
                              </p>
                            </div>

                            {riskReport.strengths && riskReport.strengths.length > 0 && (
                              <div className="mt-3 pt-2.5 border-t border-slate-800">
                                <div className="flex flex-wrap gap-2">
                                  {riskReport.strengths.map((str, idx) => (
                                    <span
                                      key={idx}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-medium text-emerald-300"
                                    >
                                      <ThumbsUp className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                                      {str}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 5-PILLAR MULTIVARIABLE MATRIX */}
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                              <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                              5-Pillar Acceptance Calibration Breakdown
                            </h4>
                            <span className="text-[11px] text-slate-400">
                              Weighted Score Calibration
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                            {riskReport.pillars && Object.entries(riskReport.pillars).map(([key, pillar]) => (
                              <div
                                key={key}
                                className="p-3 rounded-xl border border-slate-800 bg-slate-900/70 flex flex-col justify-between"
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-1 mb-1.5">
                                    <span className="text-xs font-bold text-slate-200 truncate" title={pillar.name}>
                                      {pillar.name}
                                    </span>
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${getPillarStatusBadge(pillar.status)}`}>
                                      {pillar.status}
                                    </span>
                                  </div>

                                  <div className="flex items-baseline justify-between mt-2">
                                    <span className="text-xl font-extrabold text-white">
                                      {pillar.score}
                                      <span className="text-[11px] text-slate-400 font-normal">/100</span>
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-medium">
                                      Weight: {Math.round(pillar.weight * 100)}%
                                    </span>
                                  </div>

                                  <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        pillar.score >= 80
                                          ? 'bg-emerald-500'
                                          : pillar.score >= 65
                                          ? 'bg-blue-500'
                                          : pillar.score >= 50
                                          ? 'bg-amber-500'
                                          : 'bg-rose-500'
                                      }`}
                                      style={{ width: `${pillar.score}%` }}
                                    />
                                  </div>
                                </div>

                                <p className="text-[10px] text-slate-400 mt-2.5 leading-tight line-clamp-3" title={pillar.details}>
                                  {pillar.details}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* COUNTER-OFFER THREAT DETECTION MATRIX */}
                        {riskReport.counterOfferVulnerabilities && riskReport.counterOfferVulnerabilities.length > 0 && (
                          <div>
                            <div className="flex items-center justify-between mb-3">
                              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                                Counter-Offer Vulnerabilities & Mitigation Strategies
                              </h4>
                              <span className="text-[11px] text-amber-400/80 font-medium">
                                {riskReport.counterOfferVulnerabilities.length} Risk Vectors Detected
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {riskReport.counterOfferVulnerabilities.map((vuln, idx) => (
                                <div
                                  key={idx}
                                  className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/60 flex flex-col justify-between"
                                >
                                  <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                      <span className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                                        <AlertCircle className={`w-3.5 h-3.5 flex-shrink-0 ${
                                          vuln.severity === 'HIGH' ? 'text-rose-400' : vuln.severity === 'MEDIUM' ? 'text-amber-400' : 'text-blue-400'
                                        }`} />
                                        {vuln.factor}
                                      </span>
                                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                        vuln.severity === 'HIGH'
                                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                          : vuln.severity === 'MEDIUM'
                                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                          : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                                      }`}>
                                        {vuln.severity} SEVERITY
                                      </span>
                                    </div>
                                    <p className="text-xs text-slate-300 mb-2 leading-relaxed">
                                      {vuln.vulnerabilityRationale}
                                    </p>
                                  </div>

                                  <div className="pt-2 border-t border-slate-800 mt-1">
                                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block mb-1">
                                      Recommended Mitigation:
                                    </span>
                                    <p className="text-[11px] text-slate-300 leading-relaxed bg-slate-950/60 p-2 rounded-lg border border-slate-800/80">
                                      {vuln.mitigationStrategy}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* 1-CLICK INTERACTIVE OPTIMIZATION LEVERS */}
                        {riskReport.optimizationLevers && riskReport.optimizationLevers.length > 0 && (
                          <div className="p-4 rounded-xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/30 via-slate-900 to-purple-950/20">
                            <div className="flex items-center justify-between mb-3">
                              <div>
                                <h4 className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                                  <Zap className="w-3.5 h-3.5 text-indigo-400" />
                                  AI Acceptance Optimization Levers
                                </h4>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                  Click any recommendation to instantly recalibrate compensation and regenerate offer documents.
                                </p>
                              </div>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                1-Click Patching Available
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {riskReport.optimizationLevers.map((lever) => (
                                <div
                                  key={lever.id}
                                  className="p-3 rounded-lg border border-indigo-500/20 bg-slate-900/90 flex items-center justify-between gap-3 hover:border-indigo-500/40 transition group"
                                >
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="text-xs font-bold text-white group-hover:text-indigo-200 transition">
                                        {lever.title}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/30 text-[10px] font-bold text-emerald-300 flex-shrink-0">
                                        +{lever.expectedAcceptanceLift}% Lift
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                                      {lever.description}
                                    </p>
                                    {lever.financialImpact && (
                                      <span className="text-[10px] text-slate-400 mt-1 block">
                                        Cost: {lever.financialImpact}
                                      </span>
                                    )}
                                  </div>

                                  <button
                                    onClick={() => handleApplyLever(lever)}
                                    type="button"
                                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition flex items-center gap-1 flex-shrink-0"
                                  >
                                    Apply
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="py-8 text-center text-slate-400 text-xs">
                        Configure compensation parameters above to compute acceptance probabilities and counter-offer vulnerabilities.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SECTION 4: FORMAL OFFER LETTER PREVIEW / MARKDOWN STUDIO */}
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/80">
                <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      4. Formal Offer Letter Document Studio
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs">
                      <button
                        onClick={() => setActiveTab('preview')}
                        className={`px-3 py-1 rounded-md transition font-medium ${
                          activeTab === 'preview'
                            ? 'bg-indigo-600 text-white shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Formatted Preview
                      </button>
                      <button
                        onClick={() => setActiveTab('markdown')}
                        className={`px-3 py-1 rounded-md transition font-medium ${
                          activeTab === 'markdown'
                            ? 'bg-indigo-600 text-white shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Markdown Source
                      </button>
                    </div>

                    <button
                      onClick={() =>
                        copyToClipboard(generatedOffer?.letterMarkdown || '')
                      }
                      className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition flex items-center gap-1.5"
                    >
                      {copiedLetter ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                          <span>Copy Letter</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {activeTab === 'preview' ? (
                  <div className="p-8 max-w-4xl mx-auto my-6 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl space-y-6 text-slate-300 font-sans text-sm leading-relaxed">
                    {/* Letterhead */}
                    <div className="flex items-center justify-between border-b border-slate-800 pb-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center font-black text-white text-xl">
                          AI
                        </div>
                        <div>
                          <h1 className="font-bold text-white text-lg tracking-wide">
                            AI Smart Recruitment Platform
                          </h1>
                          <p className="text-xs text-slate-400">
                            Enterprise Talent & Technology Solutions
                          </p>
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-400">
                        <p>Formal Offer of Employment</p>
                        <p className="font-semibold text-slate-200">
                          {new Date().toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })}
                        </p>
                      </div>
                    </div>

                    {/* Candidate & Position Details Table */}
                    <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-slate-400 block">Candidate:</span>
                        <span className="font-bold text-white text-sm">
                          {generatedOffer?.candidate?.name || benchmark?.candidate?.name}
                        </span>
                        <span className="text-slate-400 block text-[11px]">
                          {generatedOffer?.candidate?.email || benchmark?.candidate?.email}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Position & Level:</span>
                        <span className="font-bold text-indigo-300 text-sm">
                          {generatedOffer?.job?.title || benchmark?.job?.title} ({generatedOffer?.job?.level || benchmark?.job?.level})
                        </span>
                        <span className="text-slate-400 block text-[11px]">
                          Department: {generatedOffer?.job?.department || benchmark?.job?.department}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Reporting Manager:</span>
                        <span className="font-semibold text-slate-200">
                          {reportingManager} ({managerTitle})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Work Arrangement & Start:</span>
                        <span className="font-semibold text-slate-200">
                          {workModel} • Target Start: {startDate}
                        </span>
                      </div>
                    </div>

                    {/* Letter Body */}
                    <div className="space-y-4 text-slate-300">
                      <p>
                        Dear{' '}
                        <strong className="text-white">
                          {generatedOffer?.candidate?.name || benchmark?.candidate?.name}
                        </strong>
                        ,
                      </p>
                      <p>
                        On behalf of the leadership team, we are thrilled to extend this formal offer of employment for the position of{' '}
                        <strong className="text-indigo-300">
                          {generatedOffer?.job?.title || benchmark?.job?.title}
                        </strong>{' '}
                        within our {generatedOffer?.job?.department || benchmark?.job?.department} organization. Following your thorough interview and evaluation process, we were deeply impressed by your technical mastery, architectural vision, and alignment with our mission.
                      </p>

                      <h3 className="text-base font-bold text-white pt-2 border-b border-slate-800 pb-1">
                        Compensation & Total Rewards Summary
                      </h3>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                        <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Base Salary</span>
                          <span className="text-base font-extrabold text-white">
                            {formatMoney(activeCompensationDetails?.baseSalary || 0, activeCompensationDetails?.currency)}
                          </span>
                        </div>
                        <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Target Bonus</span>
                          <span className="text-base font-extrabold text-indigo-300">
                            {activeCompensationDetails?.bonusPercentage}%
                          </span>
                        </div>
                        <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Sign-On Bonus</span>
                          <span className="text-base font-extrabold text-emerald-400">
                            {formatMoney(activeCompensationDetails?.signingBonus || 0, activeCompensationDetails?.currency)}
                          </span>
                        </div>
                        <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block">4-Yr Equity</span>
                          <span className="text-base font-extrabold text-purple-300">
                            {formatMoney(activeCompensationDetails?.equityValue || 0, activeCompensationDetails?.currency)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2 text-xs text-slate-300 pt-2">
                        <p>
                          • <strong>Equity Incentive Plan:</strong> Subject to Board of Directors approval, you will receive an equity grant valued at{' '}
                          <strong className="text-white">
                            {formatMoney(activeCompensationDetails?.equityValue || 0, activeCompensationDetails?.currency)}
                          </strong>{' '}
                          ({activeCompensationDetails?.equitySharesOrUnits}), vesting under our standard 4-year schedule (25% after 1-year cliff, monthly thereafter).
                        </p>
                        <p>
                          • <strong>Benefits Package:</strong> Includes {activeCompensationDetails?.benefits.healthCoverage}, {activeCompensationDetails?.benefits.retirementMatch}, {activeCompensationDetails?.benefits.ptoDays} days annual PTO, and a ${activeCompensationDetails?.benefits.learningBudget}/year personal learning stipend.
                        </p>
                      </div>

                      <h3 className="text-base font-bold text-white pt-2 border-b border-slate-800 pb-1">
                        Contingencies & Acceptance
                      </h3>
                      <p className="text-xs text-slate-400">
                        This offer is contingent upon successful completion of standard background checks and right-to-work verification. To accept this offer, please sign below and return this document on or before{' '}
                        <strong className="text-slate-200">{expirationDate}</strong>.
                      </p>

                      <div className="pt-8 grid grid-cols-2 gap-8 text-xs border-t border-slate-800">
                        <div>
                          <p className="font-semibold text-slate-200">{reportingManager}</p>
                          <p className="text-slate-400">{managerTitle}</p>
                          <p className="text-slate-400">AI Smart Recruitment Platform</p>
                        </div>
                        <div>
                          <div className="border-b border-slate-700 pb-2 mb-1">
                            <span className="text-slate-400 text-[10px]">Candidate Acceptance Signature:</span>
                          </div>
                          <p className="font-semibold text-slate-300">
                            {generatedOffer?.candidate?.name || benchmark?.candidate?.name}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-slate-950 font-mono text-xs text-slate-300 overflow-x-auto max-h-[420px]">
                    <pre className="whitespace-pre-wrap leading-relaxed">
                      {generatedOffer?.letterMarkdown || 'Generating markdown source...'}
                    </pre>
                  </div>
                )}
              </div>

              {/* EXTEND OFFER NOTES & EMAIL DISPATCH */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-xl space-y-2">
                  <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
                    Internal Approval & Pipeline Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                    placeholder="e.g. Approved by Compensation Committee & VP of Engineering."
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={sendEmail}
                        onChange={(e) => setSendEmail(e.target.checked)}
                        className="rounded bg-slate-800 border-slate-700 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <span className="text-xs font-semibold text-slate-200">
                        Auto-dispatch offer email with breakdown
                      </span>
                    </label>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-900/40 text-indigo-300 border border-indigo-700/50 font-medium">
                      Email Engine
                    </span>
                  </div>

                  {sendEmail && (
                    <div className="pt-1.5 border-t border-slate-800/80 flex items-center gap-2 text-xs">
                      <span className="text-slate-400 text-[11px] whitespace-nowrap">Signature:</span>
                      <input
                        type="text"
                        value={recruiterName}
                        onChange={(e) => setRecruiterName(e.target.value)}
                        placeholder="e.g. Talent Acquisition Team"
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* FOOTER ACTIONS */}
        <div className="p-4 px-6 border-t border-slate-800 bg-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <span>Advancing status automatically syncs with Kanban Pipeline and Talent Pool.</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              disabled={extending}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition"
            >
              Cancel
            </button>

            <button
              onClick={handleExtendOffer}
              disabled={loading || extending || !generatedOffer}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/20 transition flex items-center gap-2 disabled:opacity-50"
            >
              {extending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Extending Offer...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>1-Click Extend Offer & Move to Offered</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
