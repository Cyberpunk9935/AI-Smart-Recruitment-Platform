'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import PhoneInputWithCountry from '@/components/ui/PhoneInputWithCountry';
import SkillSelectorCard from '@/components/candidate/SkillSelectorCard';
import SkillTierBadge from '@/components/candidate/SkillTierBadge';
import ProfileAvatarUploader from '@/components/ProfileAvatarUploader';
import { normalizeSkills } from '@/lib/formatters';
import {
  DEFAULT_COUNTRY_ISO,
  EMAIL_MAX_LENGTH,
  formatFullPhone,
  parsePhoneWithCountry,
  validateEmail,
  validatePhoneNumber,
} from '@/lib/validation';
import { User, Mail, MapPin, Globe, CheckCircle2, Save, AlertCircle } from 'lucide-react';

export default function CandidateProfilePage() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    location: '',
    linkedIn: '',
    github: '',
    portfolio: '',
    education: '',
    skills: '',
    experience: 0,
    bio: '',
  });
  const [phoneCountryIso, setPhoneCountryIso] = useState(DEFAULT_COUNTRY_ISO);
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmingSkills, setConfirmingSkills] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skillsLocked, setSkillsLocked] = useState(false);
  const [canRetakeSkillTest, setCanRetakeSkillTest] = useState(false);
  const [skillBadgeTier, setSkillBadgeTier] = useState<string | null>(null);
  const [skillTestScore, setSkillTestScore] = useState<number | null>(null);

  useEffect(() => {
    api
      .getMyCandidateProfile()
      .then((cand: any) => {
        const parsedSkills = Array.isArray(cand.skills)
          ? cand.skills.join(', ')
          : typeof cand.skills === 'string'
            ? (() => {
                try {
                  return JSON.parse(cand.skills).join(', ');
                } catch {
                  return cand.skills;
                }
              })()
            : '';

        const parsedPhone = parsePhoneWithCountry(cand.phone || user?.phone || '', DEFAULT_COUNTRY_ISO);
        setPhoneCountryIso(parsedPhone.countryIso);

        setSkillsLocked(Boolean(cand.skillsLocked));
        setCanRetakeSkillTest(Boolean(cand.canRetakeSkillTest));
        setSkillBadgeTier(cand.skillBadgeTier || null);
        setSkillTestScore(typeof cand.skillTestScore === 'number' ? cand.skillTestScore : null);

        setFormData({
          firstName: cand.firstName || user?.firstName || '',
          lastName: cand.lastName || user?.lastName || '',
          email: cand.email || user?.email || '',
          phone: parsedPhone.nationalNumber,
          location: cand.location || '',
          linkedIn: cand.linkedIn || '',
          github: cand.github || '',
          portfolio: cand.portfolio || '',
          education: cand.education || '',
          skills: parsedSkills,
          experience: cand.experience || 0,
          bio: cand.bio || '',
        });
      })
      .catch((err) => {
        if (user) {
          const fallbackPhone = parsePhoneWithCountry(user.phone || '', DEFAULT_COUNTRY_ISO);
          setPhoneCountryIso(fallbackPhone.countryIso);
          setFormData((prev) => ({
            ...prev,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phone: fallbackPhone.nationalNumber,
          }));
        }
        setError(err.message || null);
      })
      .finally(() => setLoading(false));
  // Only re-fetch when the signed-in user ID changes so avatar/profile refreshes do not overwrite form input
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextEmailErr = validateEmail(formData.email, { required: true });
    const nextPhoneErr = validatePhoneNumber(formData.phone, phoneCountryIso, { required: false });
    setEmailError(nextEmailErr);
    setPhoneError(nextPhoneErr);

    if (nextEmailErr || nextPhoneErr) {
      setError(nextPhoneErr || nextEmailErr || 'Please fix the validation errors before saving.');
      return;
    }

    const formattedPhone = formatFullPhone(phoneCountryIso, formData.phone);

    try {
      setSaving(true);
      const isSkillEditingLocked = skillsLocked && !canRetakeSkillTest;
      await api.updateMyCandidateProfile({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        phone: formattedPhone,
        location: formData.location.trim(),
        linkedIn: formData.linkedIn.trim(),
        github: formData.github.trim(),
        portfolio: formData.portfolio.trim(),
        education: formData.education.trim(),
        bio: formData.bio.trim(),
        experience: Number(formData.experience) || 0,
        ...(isSkillEditingLocked
          ? {}
          : {
              skills: formData.skills
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            }),
      });
      await refreshUser();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('workspace-metrics-update'));
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3500);
    } catch (err: any) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-[#101014]/75 backdrop-blur-xl p-6 rounded-xl border border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#C89B3C]/10 text-[#C89B3C] border border-[#C89B3C]/25">
                  My profile
                </span>
                {skillBadgeTier && (
                  <SkillTierBadge tier={skillBadgeTier} score={skillTestScore} size="md" />
                )}
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#EDEDED] mt-1.5">
                Candidate profile
              </h1>
              <p className="text-xs text-[#B4B4BE] mt-0.5">
                Keep your verified skills, contact details, education, and experience up to date.
              </p>
            </div>
            {saved && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4CC38A]/10 text-[#4CC38A] border border-[#4CC38A]/25 text-xs">
                <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} /> Saved
              </div>
            )}
          </div>

          <ProfileAvatarUploader compact />

          {error && (
            <div className="p-3.5 rounded-xl bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-xs text-[#B4B4BE]">Loading your profile...</div>
          ) : (
            <form onSubmit={handleSubmit} className="glass-panel p-6 rounded-xl space-y-5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[#E4E4E7] font-medium mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.5} /> First Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    className="w-full bg-[#090B0E]/95 border border-white/15 rounded-xl px-4 py-2.5 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
                  />
                </div>
                <div>
                  <label className="text-[#E4E4E7] font-medium mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.5} /> Last Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    className="w-full bg-[#090B0E]/95 border border-white/15 rounded-xl px-4 py-2.5 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
                  />
                </div>
                <div>
                  <label className="text-[#E4E4E7] font-medium mb-1.5 flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.5} /> Email Address
                    </span>
                    {!emailError && formData.email && (
                      <span className="text-[11px] font-medium text-[#4CC38A] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} /> Valid email
                      </span>
                    )}
                  </label>
                  <input
                    type="email"
                    maxLength={EMAIL_MAX_LENGTH}
                    disabled
                    value={formData.email}
                    aria-invalid={Boolean(emailError)}
                    className={`w-full bg-[#090B0E]/70 border rounded-xl px-4 py-2.5 text-[#D4D4D8] cursor-not-allowed ${
                      emailError ? 'border-[#F87171]' : 'border-white/15'
                    }`}
                  />
                  {emailError && (
                    <p className="mt-1 text-[11px] font-medium text-[#FCA5A5]" role="alert">
                      {emailError}
                    </p>
                  )}
                </div>
                <PhoneInputWithCountry
                  id="profile-phone"
                  label="Phone Number"
                  countryIso={phoneCountryIso}
                  nationalNumber={formData.phone}
                  onCountryChange={(iso) => {
                    setPhoneCountryIso(iso);
                    if (formData.phone.trim()) {
                      setPhoneError(validatePhoneNumber(formData.phone, iso, { required: false }));
                    }
                  }}
                  onNumberChange={(val) => {
                    setFormData({ ...formData, phone: val });
                    if (phoneError) setPhoneError(undefined);
                  }}
                  onBlur={() => {
                    setPhoneError(validatePhoneNumber(formData.phone, phoneCountryIso, { required: false }));
                  }}
                  optionalTag
                  error={phoneError}
                  surface="dark-glass"
                />
                <div>
                  <label className="text-[#E4E4E7] font-medium mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.5} /> Location
                  </label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="w-full bg-[#090B0E]/95 border border-white/15 rounded-xl px-4 py-2.5 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
                  />
                </div>
                <div>
                  <label className="text-[#E4E4E7] font-medium mb-1.5 block">Years of Experience</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.experience}
                    onChange={(e) => setFormData({ ...formData, experience: Number(e.target.value) })}
                    className="w-full bg-[#090B0E]/95 border border-white/15 rounded-xl px-4 py-2.5 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
                  />
                </div>
                <div>
                  <label className="text-[#E4E4E7] font-medium mb-1.5 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.5} /> LinkedIn URL
                  </label>
                  <input
                    type="text"
                    value={formData.linkedIn}
                    onChange={(e) => setFormData({ ...formData, linkedIn: e.target.value })}
                    className="w-full bg-[#090B0E]/95 border border-white/15 rounded-xl px-4 py-2.5 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
                  />
                </div>
                <div>
                  <label className="text-[#E4E4E7] font-medium mb-1.5 block">GitHub / Portfolio</label>
                  <input
                    type="text"
                    value={formData.portfolio}
                    onChange={(e) => setFormData({ ...formData, portfolio: e.target.value })}
                    className="w-full bg-[#090B0E]/95 border border-white/15 rounded-xl px-4 py-2.5 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[#E4E4E7] font-medium mb-1.5 block">Education</label>
                <input
                  type="text"
                  value={formData.education}
                  onChange={(e) => setFormData({ ...formData, education: e.target.value })}
                  placeholder="e.g. B.S. Computer Science"
                  className="w-full bg-[#090B0E]/95 border border-white/15 rounded-xl px-4 py-2.5 text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C89B3C]"
                />
              </div>

              <div>
                <span className="text-[#E4E4E7] font-medium mb-2 block">Skills</span>
                <SkillSelectorCard
                  selectedSkills={normalizeSkills(formData.skills)}
                  onChange={(nextSkills) =>
                    setFormData({ ...formData, skills: nextSkills.join(', ') })
                  }
                  locked={skillsLocked && !canRetakeSkillTest}
                  onConfirmLock={async () => {
                    const list = normalizeSkills(formData.skills);
                    if (list.length === 0) return;
                    try {
                      setConfirmingSkills(true);
                      setError(null);
                      await api.confirmMySkills(list);
                      setSkillsLocked(true);
                      setSaved(true);
                      setTimeout(() => setSaved(false), 3500);
                    } catch (err: any) {
                      setError(err?.message || 'Failed to lock skills');
                    } finally {
                      setConfirmingSkills(false);
                    }
                  }}
                  confirmingLock={confirmingSkills}
                  onRequestUnlock={() => router.push('/candidate/skill-test')}
                />
              </div>

              <div>
                <label className="text-[#E4E4E7] font-medium mb-1.5 block">Professional Summary / Bio</label>
                <textarea
                  rows={3}
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  className="w-full bg-[#090B0E]/95 border border-white/15 rounded-xl p-4 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C] leading-relaxed"
                />
              </div>

              <div className="flex justify-end pt-4 border-t border-white/[0.08]">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] font-medium transition-colors disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
