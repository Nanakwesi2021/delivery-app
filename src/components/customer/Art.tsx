import React from 'react';

/** FreshBite's own flat illustrations. All are decorative: the text next to them says what they are. */
const Svg: React.FC<{ box?: string; className?: string; children: React.ReactNode }> = ({ box = '0 0 100 80', className, children }) => (
  <svg viewBox={box} className={className} aria-hidden>
    {children}
  </svg>
);

const TILE_ART: Record<string, React.ReactNode> = {
  burgers: (
    <>
      <path d="M22 34C22 18 34 10 50 10s28 8 28 24z" fill="#F5A83B" />
      <g fill="#FFE3AE">
        <ellipse cx="40" cy="21" rx="3" ry="1.8" />
        <ellipse cx="52" cy="17" rx="3" ry="1.8" />
        <ellipse cx="62" cy="24" rx="3" ry="1.8" />
      </g>
      <path d="M18 37h64c0 6-6 8-10 5-4 5-10 5-14 0-4 5-10 5-14 0-4 5-10 5-14 0-5 3-12 1-12-5z" fill="#4CB963" />
      <path d="M24 44h52l-10 9-9-6z" fill="#FFCB3D" />
      <rect x="20" y="50" width="60" height="9" rx="4.5" fill="#7A3B1D" />
      <path d="M22 61h56v3a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8z" fill="#E8912A" />
    </>
  ),
  wraps: (
    <>
      <path d="M30 26c4-12 36-12 40 0l-4 14H34z" fill="#4CB963" />
      <circle cx="42" cy="22" r="6" fill="#E5452F" />
      <circle cx="57" cy="20" r="7" fill="#FFCB3D" />
      <circle cx="50" cy="27" r="5" fill="#B4552D" />
      <path d="M27 28h46L60 74H40z" fill="#F7D9A3" />
      <path d="M27 28h20l8 46H40z" fill="#EBC27F" />
      <path d="M32.500 46h35L60 74H40z" fill="#3F6BE0" />
      <path d="M32.500 46h16l5 28H40z" fill="#2B52BE" />
    </>
  ),
  sides: (
    <>
      <g fill="#FFC72C">
        <rect x="31" y="16" width="7" height="36" rx="1.500" transform="rotate(-8 34 34)" />
        <rect x="40" y="9" width="7" height="42" rx="1.500" />
        <rect x="58" y="12" width="7" height="40" rx="1.500" transform="rotate(6 61 32)" />
      </g>
      <g fill="#F0A818">
        <rect x="49" y="13" width="7" height="38" rx="1.500" transform="rotate(3 52 32)" />
        <rect x="66" y="20" width="7" height="32" rx="1.500" transform="rotate(12 69 36)" />
      </g>
      <path d="M26 36q24 14 48 0l-6 37H32z" fill="#E5452F" />
      <path d="M26 36q12 7 24 7v30H32z" fill="#C9341F" />
      <circle cx="50" cy="58" r="7" fill="#fff" />
    </>
  ),
  drinks: (
    <>
      <path d="M54 18l5-14 11 3-1 4-7-2-3 9z" fill="#E5452F" />
      <rect x="31" y="16" width="38" height="7" rx="3" fill="#1C6FD1" />
      <path d="M34 23h32l-4 51H38z" fill="#8CC8FF" />
      <path d="M35.500 38h29L62 74H38z" fill="#7B1E4B" />
      <path d="M35.500 38h13L49 74H38z" fill="#97305F" />
      <rect x="44" y="44" width="9" height="9" rx="2" fill="#fff" opacity=".45" transform="rotate(14 48 48)" />
    </>
  ),
  smoothies: (
    <>
      <path d="M52 20l4-16h5l-4 16z" fill="#1F9D61" />
      <path d="M34 22c0-14 32-14 32 0z" fill="#fff" />
      <path d="M31 22h38v5H31z" fill="#FFC72C" />
      <path d="M34 27h32l-5 47H39z" fill="#FF7EA5" />
      <path d="M34 27h14l1 47H39z" fill="#F0608C" />
      <path d="M68 60c0-7 12-9 13 0s-5 14-7 14-6-5-6-14z" fill="#E5342B" />
      <path d="M69 55q5 4 11 0l-3-4h-5z" fill="#1F9D61" />
    </>
  ),
  food: (
    <>
      <path d="M50 14c-17 0-29 12-29 28h58c0-16-12-28-29-28z" fill="#FFC72C" />
      <path d="M50 14c-17 0-29 12-29 28h16c0-14 5-24 13-28z" fill="#FFDD75" />
      <circle cx="50" cy="11" r="5" fill="#E5452F" />
      <rect x="15" y="44" width="70" height="7" rx="3.500" fill="#0A4A35" />
      <path d="M24 53h52c-3 10-13 16-26 16s-23-6-26-16z" fill="#1F9D61" />
    </>
  ),
  vouchers: (
    <>
      <g transform="rotate(-14 40 40)">
        <path d="M16 24h52v11a6 6 0 0 0 0 12v11H16V47a6 6 0 0 0 0-12z" fill="#FF7A3D" />
      </g>
      <g transform="rotate(6 56 44)">
        <path d="M28 28h56v12a6 6 0 0 0 0 12v12H28V52a6 6 0 0 0 0-12z" fill="#FFC72C" />
        <path d="M68 30v32" stroke="#0A4A35" strokeWidth="2" strokeDasharray="4 4" />
        <circle cx="41" cy="40" r="4" fill="none" stroke="#0A4A35" strokeWidth="3" />
        <circle cx="54" cy="52" r="4" fill="none" stroke="#0A4A35" strokeWidth="3" />
        <path d="M54 37L41 55" stroke="#0A4A35" strokeWidth="3" strokeLinecap="round" />
      </g>
    </>
  ),
  group: (
    <>
      <ellipse cx="50" cy="56" rx="44" ry="15" fill="#C98A4B" />
      <ellipse cx="50" cy="52" rx="44" ry="15" fill="#E8B06F" />
      <circle cx="24" cy="22" r="9" fill="#7A4B2A" />
      <path d="M10 48c0-20 28-20 28 0z" fill="#3F6BE0" />
      <circle cx="76" cy="22" r="9" fill="#5C3417" />
      <path d="M62 48c0-20 28-20 28 0z" fill="#E5452F" />
      <circle cx="50" cy="15" r="10" fill="#8A5530" />
      <path d="M34 44c0-24 32-24 32 0z" fill="#FFC72C" />
      <ellipse cx="50" cy="52" rx="15" ry="6" fill="#fff" />
      <path d="M38 51c2-10 22-10 24 0z" fill="#E8542F" />
      <circle cx="24" cy="55" r="4" fill="#fff" />
      <circle cx="76" cy="55" r="4" fill="#fff" />
    </>
  )
};

export const TileArt: React.FC<{ kind: string; className?: string }> = ({ kind, className }) => (
  <Svg className={className}>{TILE_ART[kind.toLowerCase()] || TILE_ART.food}</Svg>
);

/** Voucher banner: a bag of food in front of a sunrise. */
export const BagArt: React.FC<{ className?: string }> = ({ className }) => (
  <Svg box="0 0 160 100" className={className}>
    <g fill="#FFC72C">
      {[-60, -40, -20, 0, 20, 40, 60].map((a) => (
        <path key={a} d="M80 104L73 6h14z" transform={`rotate(${a} 80 104)`} />
      ))}
    </g>
    <path d="M54 38h54l5 62H49z" fill="#F4A36B" />
    <path d="M54 38h16l-3 62H49z" fill="#E08848" />
    <path d="M66 40c0-20 30-20 30 0" fill="none" stroke="#7A2E12" strokeWidth="4" />
    <circle cx="84" cy="70" r="14" fill="#fff" />
    <path d="M76 69c0-10 16-10 16 0z" fill="#F5A83B" />
    <rect x="75" y="70.500" width="18" height="3" rx="1.500" fill="#4CB963" />
    <path d="M76 75h16c0 5-3 6-5 6h-6c-2 0-5-1-5-6z" fill="#E8912A" />
  </Svg>
);

/** Menu banner: a jollof bowl with egg, plantain and greens. */
export const BowlArt: React.FC<{ className?: string }> = ({ className }) => (
  <Svg box="0 0 160 100" className={className}>
    <ellipse cx="80" cy="50" rx="62" ry="30" fill="#EAF6FF" />
    <ellipse cx="80" cy="50" rx="54" ry="24" fill="#E8542F" />
    <g fill="#F47B4E">
      <circle cx="62" cy="42" r="3" />
      <circle cx="74" cy="60" r="3" />
      <circle cx="90" cy="38" r="3" />
      <circle cx="56" cy="56" r="2.500" />
    </g>
    <g fill="#F5A83B">
      <ellipse cx="104" cy="42" rx="12" ry="7" transform="rotate(-18 104 42)" />
      <ellipse cx="112" cy="52" rx="12" ry="7" transform="rotate(-8 112 52)" />
    </g>
    <path d="M38 46c10-12 24-6 22 2s-20 14-22-2z" fill="#4CB963" />
    <path d="M34 54c8-6 20 0 16 6s-16 2-16-6z" fill="#2E9E4F" />
    <ellipse cx="82" cy="47" rx="15" ry="10" fill="#fff" />
    <circle cx="82" cy="46" r="6" fill="#FFC02E" />
    <path d="M18 50c0 32 26 56 62 56s62-24 62-56c-4 20-30 31-62 31S22 70 18 50z" fill="#8ED1FC" />
  </Svg>
);

/** Rider: a delivery scooter with a food box. */
export const ScooterArt: React.FC<{ className?: string }> = ({ className }) => (
  <Svg box="0 0 120 90" className={className}>
    <rect x="8" y="22" width="36" height="30" rx="4" fill="#FFC72C" />
    <path d="M8 34h36" stroke="#E0A100" strokeWidth="3" />
    <path d="M12 56h44l10 10h14L74 26h10" fill="none" stroke="#E5452F" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
    <path d="M10 60c4-10 34-10 40 6H12z" fill="#E5452F" />
    <rect x="34" y="48" width="26" height="7" rx="3.5" fill="#2A2A2C" />
    <path d="M78 18l12 4" stroke="#2A2A2C" strokeWidth="5" strokeLinecap="round" />
    <circle cx="82" cy="30" r="5" fill="#FFF3CC" />
    <path d="M80 34l12 34" stroke="#C9341F" strokeWidth="7" strokeLinecap="round" />
    <g fill="#2A2A2C">
      <circle cx="28" cy="74" r="13" />
      <circle cx="94" cy="74" r="13" />
    </g>
    <g fill="#EAF6FF">
      <circle cx="28" cy="74" r="6" />
      <circle cx="94" cy="74" r="6" />
    </g>
  </Svg>
);

const TAB_ART: Record<string, React.ReactNode> = {
  home: (
    <>
      <path d="M5 21L24 6l19 15v3H5z" fill="#E5452F" />
      <path d="M9 22h30v20H9z" fill="#3F8FE8" />
      <path d="M9 22h15v20H9z" fill="#2F78CC" />
      <rect x="20" y="29" width="9" height="13" rx="1.500" fill="#FFC72C" />
      <rect x="31" y="27" width="5" height="6" rx="1" fill="#EAF6FF" />
      <rect x="12" y="27" width="5" height="6" rx="1" fill="#EAF6FF" />
    </>
  ),
  search: (
    <>
      <path d="M30 30l12 12" stroke="#7A3B1D" strokeWidth="7" strokeLinecap="round" />
      <circle cx="20" cy="20" r="15" fill="#FFC72C" />
      <circle cx="20" cy="20" r="10.500" fill="#CDE9FF" />
      <path d="M13 19c1-4 4-6 7-6" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
    </>
  ),
  orders: (
    <>
      <path d="M10 14h28l3 29H7z" fill="#F4A36B" />
      <path d="M10 14h9l-2 29H7z" fill="#D9824A" />
      <path d="M17 17c0-14 14-14 14 0" fill="none" stroke="#7A2E12" strokeWidth="3" />
      <rect x="19" y="24" width="14" height="10" rx="2" fill="#fff" />
      <path d="M22 28h8M22 31h5" stroke="#1F9D61" strokeWidth="1.800" strokeLinecap="round" />
    </>
  ),
  support: (
    <>
      <path d="M9 27v-3a15 15 0 0 1 30 0v3" fill="none" stroke="#7B4DD8" strokeWidth="5" />
      <rect x="4" y="23" width="10" height="15" rx="5" fill="#FFC72C" />
      <rect x="34" y="23" width="10" height="15" rx="5" fill="#FFC72C" />
      <path d="M39 37c0 5-5 6-11 6" fill="none" stroke="#5B34AD" strokeWidth="3" strokeLinecap="round" />
      <circle cx="26" cy="43" r="3.500" fill="#E5452F" />
    </>
  )
};

export const TabArt: React.FC<{ id: string; className?: string }> = ({ id, className }) => (
  <Svg box="0 0 48 48" className={className}>
    {TAB_ART[id]}
  </Svg>
);
