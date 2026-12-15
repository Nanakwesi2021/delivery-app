import React, { Suspense, lazy } from 'react';
import type { LiveMapProps } from './LiveMap';

const positionClass = (className?: string) => (/\b(absolute|fixed)\b/.test(className || '') ? '' : 'relative');

export type { MapMarker, MarkerKind, LiveMapProps } from './LiveMap';

// Leaflet is only downloaded when a map is actually on screen.
const LiveMapImpl = lazy(() => import('./LiveMap'));

export const LiveMap: React.FC<LiveMapProps> = (props) => (
  <Suspense
    fallback={
      <div
        className={`${positionClass(props.className)} ${props.dark ? 'bg-[#111114]' : 'bg-[#EDEDED]'} animate-pulse ${props.className || ''}`}
        aria-label={props.ariaLabel}
      >
        {props.children}
      </div>
    }
  >
    <LiveMapImpl {...props} />
  </Suspense>
);
