import React from 'react';

/** Photo, or initials when there isn't one. */
export const Avatar: React.FC<{ name: string; src?: string; className?: string }> = ({ name, src, className = '' }) =>
  src ? (
    <img src={src} alt="" decoding="async" className={`rounded-full object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`rounded-full bg-[#2C2C2E] text-white text-xs font-bold flex items-center justify-center ${className}`}>
      {name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
    </span>
  );
