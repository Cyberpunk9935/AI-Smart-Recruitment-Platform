'use client';

import React, { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import PhoneInputWithCountry from '@/components/ui/PhoneInputWithCountry';
import ProfileAvatarUploader from '@/components/ProfileAvatarUploader';
import {
  DEFAULT_COUNTRY_ISO,
  formatFullPhone,
  parsePhoneWithCountry,
  validatePhoneNumber,
} from '@/lib/validation';
import {
  User as UserIcon,
  KeyRound,
  Save,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Building2,
} from 'lucide-react';

export default function AccountSettingsPage() {
  const { user, refreshUser } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneCountryIso, setPhoneCountryIso] = useState(DEFAULT_COUNTRY_ISO);
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [company, setCompany] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || '');
      setLastName(user.lastName || '');
      const parsed = parsePhoneWithCountry(user.phone || '', DEFAULT_COUNTRY_ISO);
      setPhoneCountryIso(parsed.countryIso);
      setPhone(parsed.nationalNumber);
      setCompany(user.company || '');
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setProfileMsg(null);

    if (!firstName.trim() || !lastName.trim()) {
      setProfileMsg({ type: 'error', text: 'First name and last name are required.' });
      return;
    }

    const nextPhoneErr = validatePhoneNumber(phone, phoneCountryIso, { required: false });
    setPhoneError(nextPhoneErr);
    if (nextPhoneErr) {
      setProfileMsg({ type: 'error', text: nextPhoneErr });
      return;
    }

    const formattedPhone = formatFullPhone(phoneCountryIso, phone);

    try {
      setSavingProfile(true);
      await api.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: formattedPhone || null,
        company: company.trim() || null,
      });
      await refreshUser();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('workspace-metrics-update'));
      }
      setProfileMsg({ type: 'success', text: 'Account profile saved.' });
    } catch (err: any) {
      setProfileMsg({ type: 'error', text: err.message || 'Failed to update profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPassword) return;
    setPasswordMsg(null);

    if (!currentPassword) {
      setPasswordMsg({ type: 'error', text: 'Please enter your current password.' });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordMsg({ type: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    try {
      setSavingPassword(true);
      await api.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg({ type: 'success', text: 'Password updated successfully.' });
    } catch (err: any) {
      setPasswordMsg({ type: 'error', text: err.message || 'Failed to change password.' });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <ProtectedRoute
      allowedRoles={['CANDIDATE', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'ADMIN']}
    >
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="bg-gradient-to-r from-blue-950/40 via-slate-900/65 to-indigo-950/40 p-6 rounded-2xl border border-blue-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase font-semibold">
                Account &amp; Security
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                Account Settings
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Manage your AI Smart Recruitment profile details and account password.
              </p>
            </div>
            {user && (
              <div className="px-3.5 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <p className="font-mono text-[var(--text-primary)]">{user.role}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{user.accountStatus || 'ACTIVE'}</p>
                </div>
              </div>
            )}
          </div>

          <ProfileAvatarUploader />

          <form
            onSubmit={handleSaveProfile}
            className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-blue-400" />
                Profile Information
              </h2>
              <span className="text-[11px] text-[var(--text-muted)] font-mono">{user?.email}</span>
            </div>

            {profileMsg && (
              <div
                className={`p-3 rounded-xl border flex items-center gap-2 ${
                  profileMsg.type === 'success'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/15 border-red-500/30 text-red-300'
                }`}
              >
                {profileMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{profileMsg.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">First Name *</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Last Name *</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                />
              </div>
              <PhoneInputWithCountry
                id="settings-phone"
                label="Phone Number"
                countryIso={phoneCountryIso}
                nationalNumber={phone}
                onCountryChange={(iso) => {
                  setPhoneCountryIso(iso);
                  if (phone.trim()) {
                    setPhoneError(validatePhoneNumber(phone, iso, { required: false }));
                  }
                }}
                onNumberChange={(val) => {
                  setPhone(val);
                  if (phoneError) setPhoneError(undefined);
                }}
                onBlur={() => {
                  setPhoneError(validatePhoneNumber(phone, phoneCountryIso, { required: false }));
                }}
                optionalTag
                error={phoneError}
                surface="dark-glass"
              />
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  Company / Organization
                </label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Organization name"
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition-colors disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>

          <form
            id="security"
            onSubmit={handleChangePassword}
            className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4 text-xs"
          >
            <div className="border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                Change Password
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Use a strong password with at least 8 characters including letters, numbers, and a symbol.
              </p>
            </div>

            {passwordMsg && (
              <div
                className={`p-3 rounded-xl border flex items-center gap-2 ${
                  passwordMsg.type === 'success'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/15 border-red-500/30 text-red-300'
                }`}
              >
                {passwordMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Current Password *</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">New Password *</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Confirm New Password *</label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-[var(--text-primary)] font-semibold transition-colors disabled:opacity-50"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
