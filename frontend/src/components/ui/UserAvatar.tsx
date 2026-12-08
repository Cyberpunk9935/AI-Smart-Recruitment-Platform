'use client';

import React, { useEffect, useState } from 'react';

export interface AvatarUserLike {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  avatar?: string | null;
}

interface UserAvatarProps {
  user?: AvatarUserLike | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'rounded' | 'circle';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-xl',
};

export default function UserAvatar({
  user,
  size = 'sm',
  shape = 'rounded',
  className = '',
}: UserAvatarProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user?.avatar]);

  const firstInitial = (user?.firstName?.[0] || user?.email?.[0] || 'U').toUpperCase();
  const secondInitial = (user?.lastName?.[0] || '').toUpperCase();
  const initials = `${firstInitial}${secondInitial}`;
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'User';

  const shapeClass = shape === 'circle' ? 'rounded-full' : size === 'lg' || size === 'xl' ? 'rounded-xl' : 'rounded-lg';
  const hasAvatar = Boolean(user?.avatar && !imgError);

  return (
    <div
      className={`${SIZE_CLASSES[size]} ${shapeClass} overflow-hidden bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center font-semibold text-[var(--text-primary)] shrink-0 select-none ${className}`}
      title={fullName}
    >
      {hasAvatar ? (
        <img
          src={user!.avatar!}
          alt={`${fullName} profile picture`}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
