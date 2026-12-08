'use client';

import React, { useRef, useState } from 'react';
import { Camera, Loader2, Trash2, Upload } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import UserAvatar from '@/components/ui/UserAvatar';

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
const MAX_SOURCE_BYTES = 5 * 1024 * 1024; // 5 MB source image limit before resizing

async function resizeImageToDataUrl(file: File, targetSize = 256): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const imageEl = new Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () => reject(new Error('Could not decode selected image file.'));
      imageEl.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is unavailable in this browser.');
    }

    // Center-crop square cover fit
    const minSide = Math.min(img.width, img.height);
    const sx = Math.max(0, (img.width - minSide) / 2);
    const sy = Math.max(0, (img.height - minSide) / 2);
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

    const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const quality = outputType === 'image/jpeg' ? 0.86 : undefined;
    const dataUrl = canvas.toDataURL(outputType, quality);

    if (dataUrl.length > 340_000) {
      return canvas.toDataURL('image/jpeg', 0.8);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface ProfileAvatarUploaderProps {
  compact?: boolean;
}

export default function ProfileAvatarUploader({ compact = false }: ProfileAvatarUploaderProps) {
  const { user, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedback(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setFeedback({ type: 'error', text: 'Please upload a PNG, JPG, WEBP, or GIF image.' });
      return;
    }

    if (file.size > MAX_SOURCE_BYTES) {
      setFeedback({ type: 'error', text: 'Selected image must be 5 MB or smaller.' });
      return;
    }

    try {
      setBusy(true);
      const dataUrl = await resizeImageToDataUrl(file);
      await api.updateProfile({ avatar: dataUrl });
      await refreshUser();
      setFeedback({ type: 'success', text: 'Profile picture updated across your workspace icon.' });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to update profile picture.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (busy || !user?.avatar) return;
    try {
      setBusy(true);
      setFeedback(null);
      await api.updateProfile({ avatar: null });
      await refreshUser();
      setFeedback({ type: 'success', text: 'Profile picture removed.' });
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to remove profile picture.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`glass-panel rounded-2xl border border-[var(--border-subtle)] ${
        compact ? 'p-4' : 'p-6'
      } space-y-3`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <UserAvatar user={user} size="xl" shape="circle" />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change profile picture"
              title="Upload profile picture"
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white border-2 border-[var(--bg-surface)] flex items-center justify-center shadow-md transition-colors disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Profile Picture
            </h2>
            <p className="text-xs text-[var(--text-muted)] max-w-md">
              Displayed as your workspace icon in the sidebar, navigation bar, and account profile across your{' '}
              <span className="font-mono text-[var(--text-secondary)]">{user?.role || 'USER'}</span> role.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileSelected}
            className="hidden"
            aria-label="Choose profile picture file"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            data-testid="upload-avatar-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            {user?.avatar ? 'Change photo' : 'Upload photo'}
          </button>

          {user?.avatar && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRemoveAvatar}
              data-testid="remove-avatar-btn"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:border-[var(--error-border)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--error-text)] text-xs font-medium transition-colors disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`px-3 py-2 rounded-lg border text-xs ${
            feedback.type === 'success'
              ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success-text)]'
              : 'bg-[var(--error-bg)] border-[var(--error-border)] text-[var(--error-text)]'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
}
