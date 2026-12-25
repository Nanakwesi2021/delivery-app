import React from 'react';

/** Keeps a crash inside `children` from blanking everything around it. */
export class ErrorBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error('[App] A part of the screen failed:', error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Last resort, when a whole app fails. The bag and sign-in are kept, so reloading carries on. */
export const AppFailed: React.FC = () => (
  <div role="alert" className="app-viewport w-full bg-white flex flex-col items-center justify-center gap-4 p-8 text-center">
    <h1 className="text-[22px] font-semibold text-black">Something went wrong</h1>
    <p className="max-w-xs text-[15px] text-[#6E6E73]">Reload to carry on. Your bag and your sign-in are safe.</p>
    <button type="button" onClick={() => window.location.reload()} className="min-h-[50px] px-8 rounded-full bg-forest text-white text-[16px] font-semibold">
      Reload
    </button>
  </div>
);
