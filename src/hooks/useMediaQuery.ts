import { useEffect, useState } from 'react';
import { isNative } from '../services/native';

export function useMediaQuery(query: string): boolean {
  const get = () => typeof window !== 'undefined' && window.matchMedia(query).matches;
  const [matches, setMatches] = useState<boolean>(get);

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/**
 * True when the app is running on a real phone/small screen, as an installed
 * PWA, or inside the Capacitor native shell. In these cases the app should
 * fill the screen edge-to-edge instead of drawing a mock device frame.
 */
export function useIsCompactDevice(): boolean {
  const isSmall = useMediaQuery('(max-width: 640px), (max-height: 560px) and (pointer: coarse)');
  const isStandalone = useMediaQuery('(display-mode: standalone)');
  return isNative || isSmall || isStandalone;
}
