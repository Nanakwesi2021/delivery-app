import React, { Suspense, lazy } from 'react';
import { ErrorBoundary } from '../common/ErrorBoundary';
import type { LiveMapProps } from './LiveMap';

const positionClass = (className?: string) => (/\b(absolute|fixed)\b/.test(className || '') ? '' : 'relative');

export type { MapMarker, MarkerKind, LiveMapProps } from './LiveMap';

// Leaflet is only downloaded when a map is actually on screen.
const LiveMapImpl = lazy(() => import('./LiveMap'));

export const LiveMap: React.FC<LiveMapProps> = (props) => (
  // Also covers the map code failing to download on a bad connection.
  <ErrorBoundary
    fallback={
      <div className={`${positionClass(props.className)} bg-[#EDEDED] flex items-center justify-center text-[14px] text-[#545454] ${props.className || ''}`}>
        The map isn’t available right now
      </div>
    }
  >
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
  </ErrorBoundary>
);
