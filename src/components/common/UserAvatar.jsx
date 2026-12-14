import React, { useState, useEffect } from 'react';
import { User } from 'lucide-react';

export default function UserAvatar({ user, sizeClass = 'w-6 h-6', textClass = 'text-[11px]' }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user?.avatar_url]);

  const rawUrl = (user?.avatar_url || '').trim();
  const initials = (user?.full_name || user?.username || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (rawUrl && !imgError) {
    return (
      <img
        src={rawUrl}
        alt={user?.full_name || 'User'}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 border border-black/10`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-amber-700 to-orange-800 text-amber-50 font-bold flex items-center justify-center shrink-0 shadow-xs`}
    >
      {initials ? (
        <span className={textClass}>{initials}</span>
      ) : (
        <User className="w-3.5 h-3.5" />
      )}
    </div>
  );
}