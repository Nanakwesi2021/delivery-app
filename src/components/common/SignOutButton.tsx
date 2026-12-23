import React from 'react';
import { LogOut } from 'lucide-react';
import { useApp } from '../../context/AppContext';

/** Staff apps, live mode only: the demo has no accounts. */
export const SignOutButton: React.FC<{ className?: string; label?: string }> = ({ className = '', label }) => {
  const { isDemo, signOut } = useApp();
  if (isDemo) return null;
  return (
    <button
      type="button"
      onClick={() => window.confirm('Sign out of this app?') && signOut()}
      aria-label="Sign out"
      className={`flex items-center justify-center gap-2 ${className}`}
    >
      <LogOut className="w-4 h-4" aria-hidden />
      {label && <span>{label}</span>}
    </button>
  );
};
