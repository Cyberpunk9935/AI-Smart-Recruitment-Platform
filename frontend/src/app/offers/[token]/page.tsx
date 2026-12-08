'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  X,
  Download,
  Send,
  Loader2,
  AlertCircle,
  Calendar,
  DollarSign,
  Briefcase,
  Building2,
  MapPin,
  Clock,
  Award,
  PenTool,
  Eye,
  EyeOff,
  FileText,
  TrendingUp,
} from 'lucide-react';
import { useParams } from 'next/navigation';
import { motion } from 'motion/react';
import { VideoBackgroundToggle } from '@/components/VideoBackground';

interface OfferPortalData {
  applicationId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  jobLevel: string;
  jobDepartment: string;
  offerPackage: {
    startDate: string;
    expirationDate: string;
    compensation: {
      baseSalary: number;
      currency: string;
      bonusPercentage: number;
      targetBonusAmount: number;
      signingBonus: number;
      equityValue: number;
      equitySharesOrUnits: string;
      totalFirstYearTargetCash: number;
      totalFourYearPackageValue: number;
      benefits: {
        healthCoverage: string;
        retirementMatch: string;
        ptoDays: number;
        remoteStipend: number;
        learningBudget: number;
      };
    };
    letterMarkdown: string;
  };
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  expirationDate: string;
}

export default function OfferAcceptancePage() {
  const params = useParams();
  const token = params.token as string;

  const [offer, setOffer] = useState<OfferPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'letter'>('summary');
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [candidateFullName, setCandidateFullName] = useState('');
  const [feedback, setFeedback] = useState('');
  const [action, setAction] = useState<'ACCEPT' | 'DECLINE' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [responseMessage, setResponseMessage] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Fetch offer details
  useEffect(() => {
    const fetchOffer = async () => {
      try {
        setLoading(true);
        const response = await fetch(`/api/offers/portal/${token}`);

        if (!response.ok) {
          throw new Error('Failed to load offer');
        }

        const data = await response.json();
        setOffer(data.data);
        setCandidateFullName(data.data.candidateName);
      } catch (err: any) {
        setError(err.message || 'Failed to load offer details');
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchOffer();
    }
  }, [token]);

  // Initialize signature canvas
  useEffect(() => {
    if (showSignatureModal && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = canvas.offsetWidth;
        canvas.height = 120;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, canvas.height - 20);
        ctx.lineTo(canvas.width, canvas.height - 20);
        ctx.stroke();
      }
    }
  }, [showSignatureModal]);

  // Signature drawing
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (ctx) {
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, canvas.height - 20);
        ctx.lineTo(canvas.width, canvas.height - 20);
        ctx.stroke();
      }
    }
  };

  const submitResponse = async () => {
    try {
      setSubmitting(true);
      const signatureDataUrl = canvasRef.current?.toDataURL() || '';

      const response = await fetch(`/api/offers/portal/${token}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          candidateName: candidateFullName,
          signatureDataUrl: action === 'ACCEPT' ? signatureDataUrl : undefined,
          feedback: feedback || undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to submit response');
      }

      const result = await response.json();
      setSubmitted(true);
      setResponseMessage(result.data.message);
      setShowSignatureModal(false);
    } catch (err: any) {
      setError(err.message || 'Failed to submit response');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent p-4">
        <div className="glass-panel rounded-2xl px-8 py-6 text-center">
          <Loader2 className="w-12 h-12 animate-spin text-blue-500 mx-auto mb-4" />
          <p className="text-[var(--text-secondary)] font-medium">Loading your offer...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent p-4">
        <div className="glass-panel rounded-2xl p-8 max-w-md w-full">
          <div className="flex items-center gap-3 mb-4">
            <AlertCircle className="w-6 h-6 text-red-500" />
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Offer Not Found</h1>
          </div>
          <p className="text-[var(--text-secondary)]">{error}</p>
        </div>
      </div>
    );
  }

  if (!offer) {
    return null;
  }

  if (submitted) {
    const accepted = action === 'ACCEPT';
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white/90 backdrop-blur-xl rounded-2xl shadow-xl p-8 max-w-md w-full text-center border border-slate-200/80"
        >
          <div className="relative w-20 h-20 mx-auto mb-4 flex items-center justify-center">
            {accepted ? (
              <>
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => (
                  <motion.span
                    key={deg}
                    aria-hidden="true"
                    initial={{ scale: 0, opacity: 0.9, x: 0, y: 0 }}
                    animate={{
                      scale: [0, 1.15, 0.7],
                      opacity: [0.95, 0.85, 0],
                      x: Math.cos((deg * Math.PI) / 180) * 34,
                      y: Math.sin((deg * Math.PI) / 180) * 34,
                    }}
                    transition={{ duration: 0.9, delay: 0.25 + idx * 0.02, ease: 'easeOut' }}
                    className={`absolute w-1.5 h-1.5 rounded-full ${
                      idx % 2 === 0 ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                  />
                ))}
                <svg viewBox="0 0 64 64" className="w-16 h-16 relative z-10">
                  <motion.circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="rgba(22, 163, 74, 0.1)"
                    stroke="#16a34a"
                    strokeWidth="3"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M20 33 L28 41 L44 23"
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: 0.25, duration: 0.35, ease: 'easeOut' }}
                  />
                </svg>
              </>
            ) : (
              <CheckCircle2 className="w-16 h-16 text-slate-600" />
            )}
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {accepted ? 'Welcome!' : 'Thank You'}
          </h1>
          <p className="text-gray-600 mb-6">{responseMessage}</p>
          <p className="text-sm text-gray-600">
            A confirmation has been sent to {offer.candidateEmail}
          </p>
        </motion.div>
      </div>
    );
  }

  const comp = offer.offerPackage.compensation;
  const isExpired = new Date(offer.expirationDate) < new Date();

  return (
    <div className="min-h-screen bg-transparent p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-end mb-3">
          <VideoBackgroundToggle />
        </div>
        {/* Header */}
        <div className="bg-white/88 backdrop-blur-xl rounded-t-2xl shadow-lg p-6 md:p-8 border-b border-slate-200">
          <div className="mb-6">
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
              Offer of Employment
            </h1>
            <p className="text-gray-600">
              {offer.jobLevel} {offer.jobTitle} • {offer.jobDepartment}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="flex items-start gap-3">
              <Briefcase className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-600 mb-0.5">Position</p>
                <p className="font-semibold text-gray-900">
                  {offer.jobLevel} {offer.jobTitle}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-600 mb-0.5">Start Date</p>
                <p className="font-semibold text-gray-900">
                  {new Date(offer.offerPackage.startDate).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm text-gray-600 mb-0.5">Offer Expires</p>
                <p className={`font-semibold ${isExpired ? 'text-red-600' : 'text-gray-900'}`}>
                  {new Date(offer.expirationDate).toLocaleDateString()}
                </p>
              </div>
            </div>
          </div>

          {isExpired && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">
                This offer has expired. Please contact the hiring team if you need an extension.
              </p>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="bg-white shadow-lg border-b border-slate-200">
          <div className="flex gap-1 px-6 md:px-8">
            <button
              onClick={() => setActiveTab('summary')}
              className={`px-4 py-4 font-medium border-b-2 transition-colors ${
                activeTab === 'summary'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <DollarSign className="w-5 h-5 inline mr-2" />
              Total Rewards
            </button>
            <button
              onClick={() => setActiveTab('letter')}
              className={`px-4 py-4 font-medium border-b-2 transition-colors ${
                activeTab === 'letter'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <FileText className="w-5 h-5 inline mr-2" />
              Offer Letter
            </button>
          </div>
        </div>

        {/* Content */}
        {activeTab === 'summary' && (
          <div className="bg-white shadow-lg p-6 md:p-8">
            {/* Compensation Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              {/* Base Salary */}
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-6 border border-blue-200">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-blue-700">Annual Base Salary</p>
                  <DollarSign className="w-5 h-5 text-blue-600" />
                </div>
                <p className="text-3xl font-bold text-blue-900">
                  {comp.currency} ${comp.baseSalary.toLocaleString()}
                </p>
                <p className="text-xs text-blue-600 mt-2">Paid semi-monthly</p>
              </div>

              {/* Target Bonus */}
              <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-xl p-6 border border-emerald-200">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-emerald-700">Target Bonus</p>
                  <Award className="w-5 h-5 text-emerald-600" />
                </div>
                <p className="text-3xl font-bold text-emerald-900">
                  {comp.bonusPercentage}% (~${comp.targetBonusAmount.toLocaleString()})
                </p>
                <p className="text-xs text-emerald-600 mt-2">Based on company & individual OKRs</p>
              </div>

              {/* Signing Bonus */}
              <div className="bg-amber-50 rounded-xl p-6 border border-amber-200">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-amber-800">Signing bonus</p>
                  <CheckCircle2 className="w-5 h-5 text-amber-700" strokeWidth={1.5} />
                </div>
                <p className="text-3xl font-bold font-mono tabular-nums text-amber-950">
                  {comp.signingBonus > 0 ? `${comp.currency} $${comp.signingBonus.toLocaleString()}` : 'N/A'}
                </p>
                <p className="text-xs text-amber-700 mt-2">Upon first payroll</p>
              </div>

              {/* Equity */}
              <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-6 border border-orange-200">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-orange-700">Equity Grant</p>
                  <TrendingUp className="w-5 h-5 text-orange-600" />
                </div>
                <p className="text-3xl font-bold text-orange-900">
                  {comp.equitySharesOrUnits}
                </p>
                <p className="text-xs text-orange-600 mt-2">FMV: {comp.currency} ${comp.equityValue.toLocaleString()}</p>
              </div>
            </div>

            {/* First Year & 4-Year Values */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="bg-slate-50 rounded-lg p-6 border border-slate-200">
                <p className="text-sm text-gray-600 mb-2">First-Year Target Cash</p>
                <p className="text-2xl font-bold text-gray-900">
                  {comp.currency} ${comp.totalFirstYearTargetCash.toLocaleString()}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-6 border border-slate-200">
                <p className="text-sm text-gray-600 mb-2">4-Year Package Value</p>
                <p className="text-2xl font-bold text-gray-900">
                  {comp.currency} ${comp.totalFourYearPackageValue.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Benefits */}
            <div className="bg-slate-50 rounded-lg p-6 border border-slate-200">
              <h3 className="font-bold text-gray-900 mb-4">Comprehensive Benefits</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-blue-600 mt-2 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Healthcare</p>
                    <p className="text-xs text-gray-600">{comp.benefits.healthCoverage}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-blue-600 mt-2 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Retirement</p>
                    <p className="text-xs text-gray-600">{comp.benefits.retirementMatch}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-blue-600 mt-2 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 text-sm">PTO</p>
                    <p className="text-xs text-gray-600">{comp.benefits.ptoDays} days annually</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-blue-600 mt-2 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Remote Stipend</p>
                    <p className="text-xs text-gray-600">{comp.currency} ${comp.benefits.remoteStipend.toLocaleString()}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-2 h-2 rounded-full bg-blue-600 mt-2 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-gray-900 text-sm">Learning Budget</p>
                    <p className="text-xs text-gray-600">{comp.currency} ${comp.benefits.learningBudget.toLocaleString()} annually</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'letter' && (
          <div className="bg-white shadow-lg p-6 md:p-8">
            <div className="prose prose-sm max-w-none">
              {offer.offerPackage.letterMarkdown.split('\n').map((line, idx) => {
                if (line.startsWith('# ')) {
                  return (
                    <h1 key={idx} className="text-2xl font-bold text-gray-900 mt-6 mb-4">
                      {line.replace('# ', '')}
                    </h1>
                  );
                } else if (line.startsWith('### ')) {
                  return (
                    <h3 key={idx} className="text-lg font-bold text-gray-900 mt-4 mb-2">
                      {line.replace('### ', '')}
                    </h3>
                  );
                } else if (line.startsWith('**') && line.endsWith('**')) {
                  return (
                    <p key={idx} className="font-semibold text-gray-900">
                      {line.replace(/\*\*/g, '')}
                    </p>
                  );
                } else if (line.trim() === '') {
                  return <div key={idx} className="h-2" />;
                } else if (line.startsWith('- ')) {
                  return (
                    <li key={idx} className="ml-4 text-gray-700">
                      {line.replace('- ', '')}
                    </li>
                  );
                } else {
                  return (
                    <p key={idx} className="text-gray-700 leading-relaxed">
                      {line}
                    </p>
                  );
                }
              })}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        {!isExpired && offer.status === 'PENDING' && (
          <div className="bg-white shadow-lg rounded-b-2xl p-6 md:p-8 flex gap-4 justify-end">
            <button
              onClick={() => {
                setAction('DECLINE');
                setShowSignatureModal(true);
              }}
              className="px-6 py-3 border-2 border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <X className="w-5 h-5 inline mr-2" />
              Decline
            </button>
            <button
              onClick={() => {
                setAction('ACCEPT');
                setShowSignatureModal(true);
              }}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              <CheckCircle2 className="w-5 h-5 inline mr-2" />
              Accept Offer
            </button>
          </div>
        )}

        {isExpired && (
          <div className="bg-gray-100 rounded-b-2xl p-6 md:p-8 text-center text-gray-600">
            This offer has expired and can no longer be accepted or declined.
          </div>
        )}

        {offer.status === 'ACCEPTED' && (
          <div className="bg-green-50 rounded-b-2xl p-6 md:p-8 border-t-4 border-green-600 flex gap-3">
            <CheckCircle2 className="w-6 h-6 text-green-600 flex-shrink-0" />
            <div>
              <p className="font-bold text-green-900">Offer Accepted</p>
              <p className="text-sm text-green-700">Welcome to the team! A confirmation has been sent to your email.</p>
            </div>
          </div>
        )}

        {offer.status === 'DECLINED' && (
          <div className="bg-gray-100 rounded-b-2xl p-6 md:p-8 border-t-4 border-gray-400 flex gap-3">
            <X className="w-6 h-6 text-gray-600 flex-shrink-0" />
            <div>
              <p className="font-bold text-gray-900">Offer Declined</p>
              <p className="text-sm text-gray-700">Thank you for considering this opportunity.</p>
            </div>
          </div>
        )}
      </div>

      {/* Signature Modal */}
      {showSignatureModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">
                {action === 'ACCEPT' ? 'Accept Offer' : 'Decline Offer'}
              </h2>
              <button
                onClick={() => setShowSignatureModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Full Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={candidateFullName}
                  onChange={(e) => setCandidateFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-4 py-2 border border-gray-300 bg-white text-gray-900 placeholder:text-gray-500 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              {/* Feedback (optional) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {action === 'DECLINE' ? 'Reason for Declining' : 'Additional Comments'} (Optional)
                </label>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder={action === 'DECLINE' ? 'Please share your reason...' : 'Any comments?'}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 bg-white text-gray-900 placeholder:text-gray-500 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                />
              </div>

              {/* Signature Canvas (for accept only) */}
              {action === 'ACCEPT' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <PenTool className="w-4 h-4" />
                    Digital Signature
                  </label>
                  <canvas
                    ref={canvasRef}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                    className="w-full border-2 border-dashed border-gray-300 rounded-lg cursor-crosshair bg-white"
                  />
                  <button
                    onClick={clearSignature}
                    className="mt-2 text-sm text-gray-600 hover:text-gray-900 font-medium"
                  >
                    Clear Signature
                  </button>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowSignatureModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={submitResponse}
                  disabled={submitting || !candidateFullName.trim()}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      {action === 'ACCEPT' ? 'Accept' : 'Decline'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
