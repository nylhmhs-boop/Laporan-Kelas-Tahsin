import { useState } from 'react';
import { getInitials } from '../types';

interface StudentAvatarProps {
  name: string;
  photoUrl?: string;
  gender?: 'L' | 'P';
  size?: 'sm' | 'md' | 'lg';
}

export function StudentAvatar({ name, photoUrl, gender = 'L', size = 'md' }: StudentAvatarProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
      ? 'w-14 h-14 text-base'
      : 'w-10 h-10 text-xs';

  const palette =
    gender === 'P'
      ? 'bg-[#FAF5E4] text-[#8C6407] border-[#E8DCA8]'
      : 'bg-[#ECFDF5] text-[#065F46] border-[#C6E8D9]';

  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={`Foto ${name}`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} rounded-full object-cover border border-[#E6E1D6] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dims} ${palette} rounded-full border font-semibold flex items-center justify-center shrink-0 select-none`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
}
