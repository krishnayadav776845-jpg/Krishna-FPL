import React, { useState } from 'react';
import { getInitials, isSafeUrl, roleShort } from '../utils/format';

interface Props {
  name: string;
  photoUrl?: string;
  role?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-20 h-20 text-xl',
  xl: 'w-32 h-32 md:w-40 md:h-40 text-4xl',
};

export const PlayerAvatar: React.FC<Props> = ({ name, photoUrl, role, size = 'md', className = '' }) => {
  const [failed, setFailed] = useState(false);
  const validPhoto = photoUrl && isSafeUrl(photoUrl) && !failed;

  if (validPhoto) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-xl object-cover object-top bg-elevated shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 text-amber-300 font-display font-bold flex flex-col items-center justify-center shrink-0 select-none border border-hairline ${className}`}
      aria-label={name}
    >
      <span>{getInitials(name)}</span>
      {role && size !== 'sm' && (
        <span className="font-sans text-[10px] font-semibold tracking-wider opacity-80 text-white/80">
          {roleShort(role)}
        </span>
      )}
    </div>
  );
};
