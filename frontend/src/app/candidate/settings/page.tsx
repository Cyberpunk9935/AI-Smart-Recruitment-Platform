'use client';

import React, { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import ProfileAvatarUploader from '@/components/ProfileAvatarUploader';
import { api } from '@/lib/api';
import { Shield, CheckCircle2, Save, Bell } from 'lucide-react';

export default function CandidateSettingsPage() {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    emailAlerts: true,
    smsAlerts: false,
    profilePublic: true,
    aiMatchingOptIn: true,
  });

  useEffect(() => {
    api
      .getMyCandidateProfile()
      .then((cand: any) => {
        if (cand?.notificationPrefs) {
          try {
            const parsed = JSON.parse(cand.notificationPrefs);
            setSettings((prev) => ({ ...prev, ...parsed }));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.updateMyCandidateProfile({
        notificationPrefs: JSON.stringify(settings),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-gradient-to-r from-blue-950/40 via-slate-900/65 to-indigo-950/40 p-6 rounded-2xl border border-blue-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase font-semibold">
                Preferences
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                Account &amp; Privacy Settings
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Manage notification channels, AI matching permissions, and security settings.
              </p>
            </div>
            {saved && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs">
                <CheckCircle2 className="w-4 h-4" /> Preferences saved
              </div>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-6 text-xs">
            <ProfileAvatarUploader compact />
            <div className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-400" /> Notification Preferences
              </h2>
              <div className="space-y-3">
                <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] cursor-pointer">
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">Email Notifications</p>
                    <p className="text-[var(--text-muted)] text-[11px]">
                      Receive updates regarding application status and interview invites.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.emailAlerts}
                    onChange={(e) => setSettings({ ...settings, emailAlerts: e.target.checked })}
                    className="w-4 h-4 rounded bg-[var(--bg-surface)] border-[var(--border-subtle)] text-blue-600"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] cursor-pointer">
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">SMS Alerts</p>
                    <p className="text-[var(--text-muted)] text-[11px]">
                      Get SMS reminders for upcoming interviews.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.smsAlerts}
                    onChange={(e) => setSettings({ ...settings, smsAlerts: e.target.checked })}
                    className="w-4 h-4 rounded bg-[var(--bg-surface)] border-[var(--border-subtle)] text-blue-600"
                  />
                </label>
              </div>
            </div>

            <div className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Shield className="w-4 h-4 text-purple-400" /> AI Matching &amp; Privacy
              </h2>
              <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] cursor-pointer">
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">AI Candidate Matching</p>
                  <p className="text-[var(--text-muted)] text-[11px]">
                    Allow AI recruitment matching against open positions.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.aiMatchingOptIn}
                  onChange={(e) => setSettings({ ...settings, aiMatchingOptIn: e.target.checked })}
                  className="w-4 h-4 rounded bg-[var(--bg-surface)] border-[var(--border-subtle)] text-blue-600"
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium transition-colors disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </form>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
