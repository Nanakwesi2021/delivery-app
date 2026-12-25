import React from 'react';

const INK = '#141414';
const line = { stroke: INK, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** FreshBite's own food characters. `face` is where the eyes and mouth sit. */
const ART: Record<string, { name: string; bg: string; face: number; body: React.ReactNode }> = {
  burger: {
    name: 'Burger',
    bg: '#06C167',
    face: 36,
    body: (
      <g {...line}>
        <path d="M20 70h60v6a10 10 0 0 1-10 10H30a10 10 0 0 1-10-10z" fill="#E9A447" />
        <rect x="17" y="61" width="66" height="10" rx="5" fill="#6B3A20" />
        <path d="M16 56q8 9 17 0t17 0 17 0 17 0v5H16z" fill="#A5E05B" />
        <path d="M18 56c0-24 14-36 32-36s32 12 32 36z" fill="#F4B860" />
      </g>
    )
  },
  jollof: {
    name: 'Jollof',
    bg: '#FFD84D',
    face: 62,
    body: (
      <g {...line}>
        <path d="M22 50q4-14 14-13 6-13 18-8 12-5 16 8 9 1 9 13z" fill="#E8542F" />
        <path d="M14 50h72c0 22-14 36-36 36S14 72 14 50z" fill="#fff" />
      </g>
    )
  },
  pepper: {
    name: 'Pepper',
    bg: '#FFE9DC',
    face: 46,
    body: (
      <g {...line}>
        <path d="M24 40c0-12 12-16 26-16s26 4 26 18c0 22-14 32-34 48 2-14-18-28-18-50z" fill="#E5342B" />
        <path d="M34 27q16 9 32 0-6-9-14-8 0-7 7-10l-6-3q-9 5-8 13-7 0-11 8z" fill="#2E9E4F" />
      </g>
    )
  },
  plantain: {
    name: 'Plantain',
    bg: '#3D2C8D',
    face: 50,
    body: (
      <path {...line} d="M58 10l8 3q0 6 4 12c12 20 6 50-22 64-8 3-16 1-17-4 12-8 13-20 10-36-3-18 8-26 17-31z" fill="#FFD23F" transform="translate(-2 0)" />
    )
  },
  sobolo: {
    name: 'Sobolo',
    bg: '#F9B7D0',
    face: 56,
    body: (
      <g {...line}>
        <path d="M58 28l6-20 9 3" fill="none" />
        <path d="M26 28h48l-6 60H32z" fill="#fff" />
        <path d="M28 40h44l-4 48H32z" fill="#A3123F" />
      </g>
    )
  },
  avocado: {
    name: 'Avocado',
    bg: '#FF8A5B',
    face: 40,
    body: (
      <g {...line}>
        <path d="M50 12c14 0 16 16 22 28s6 48-22 48-28-36-22-48 8-28 22-28z" fill="#3B7A3B" />
        <path d="M50 20c9 0 11 12 16 23s4 38-16 38-21-27-16-38 7-23 16-23z" fill="#E6EFA0" />
        <circle cx="50" cy="66" r="9" fill="#8A5A33" />
      </g>
    )
  },
  egg: {
    name: 'Egg',
    bg: '#8ED1FC',
    face: 52,
    body: (
      <g {...line}>
        <path d="M46 16c14-4 18 8 26 14s18 14 12 28-14 10-22 20-24 14-34 4-2-14-10-24-4-22 6-26 10-13 22-16z" fill="#fff" />
        <circle cx="50" cy="54" r="19" fill="#FFC02E" />
      </g>
    )
  },
  coconut: {
    name: 'Coconut',
    bg: '#1F1F21',
    face: 58,
    body: (
      <g {...line} stroke="#fff">
        <circle cx="50" cy="54" r="33" fill="#7A4B2A" />
        <ellipse cx="50" cy="32" rx="25" ry="9" fill="#fff" />
        <path d="M58 33l9-23" />
      </g>
    )
  }
};

export const AVATARS = Object.entries(ART).map(([id, a]) => ({ id, name: a.name }));

export const AvatarArt: React.FC<{ id?: string; className?: string }> = ({ id, className = '' }) => {
  const art = ART[id || ''] || ART.burger;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <rect width="100" height="100" fill={art.bg} />
      {art.body}
      <g transform={`translate(0 ${art.face})`}>
        <g fill="#fff" stroke={INK} strokeWidth="1.5">
          <circle cx="42" r="6" />
          <circle cx="58" r="6" />
        </g>
        <g fill={INK}>
          <circle cx="43" cy="1" r="2.8" />
          <circle cx="57" cy="1" r="2.8" />
        </g>
        <path d="M45 10q5 5 10 0" fill="none" {...line} />
      </g>
    </svg>
  );
};
