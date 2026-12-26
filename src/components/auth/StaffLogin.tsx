import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api, ApiError, toServerRole } from '../../services/api';
import { ScooterArt, TileArt } from '../customer/Art';
import { Role } from '../../types';

const TITLES: Record<string, { title: string; subtitle: string; art: React.ReactNode }> = {
  vendor: { title: 'Kitchen sign-in', subtitle: 'Orders, prep and menu for the FreshBite kitchen.', art: <TileArt kind="food" className="h-16" /> },
  driver: { title: 'Rider sign-in', subtitle: 'Go online to receive delivery jobs.', art: <ScooterArt className="h-16" /> },
  admin: { title: 'Operations sign-in', subtitle: 'FreshBite admin dashboard.', art: <TileArt kind="group" className="h-16" /> }
};

/** Password sign-in for kitchen, driver and admin staff. */
export const StaffLogin: React.FC<{ role: Role }> = ({ role }) => {
  const { completeSignIn, session, signOut } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = TITLES[role] || TITLES.admin;
  const wrongAccount = session && session.role !== toServerRole(role);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api.login(identifier.trim(), password);
      if (result.user.role !== toServerRole(role)) {
        api.logout();
        const label = role === 'vendor' ? 'a kitchen' : role === 'admin' ? 'an admin' : 'a rider';
        throw new Error(`That account isn’t ${label} account.`);
      }
      await completeSignIn(result);
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full px-3.5 py-3.5 rounded-[12px] bg-[#F4F4F5] border border-transparent text-base focus:outline-none focus:border-forest';

  return (
    <div className="flex-1 flex items-center justify-center p-6 scroll-area bg-white">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5" aria-labelledby="staff-signin-title">
        <div className="space-y-2">
          {copy.art}
          <h1 id="staff-signin-title" className="text-[24px] font-semibold">
            {copy.title}
          </h1>
          <p className="text-sm text-[#545454]">{copy.subtitle}</p>
        </div>

        {wrongAccount && (
          <p className="text-sm rounded-lg px-3 py-2 bg-amber-50 text-amber-800 border border-amber-200">
            You’re signed in as {session!.name} ({session!.role}).{' '}
            <button type="button" onClick={signOut} className="underline font-semibold">
              Sign out
            </button>
          </p>
        )}

        <label className="block space-y-1.5">
          <span className="text-[14px] font-medium text-[#3A3A3C]">Email or phone</span>
          <input
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className={field}
            autoFocus
            required
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[14px] font-medium text-[#3A3A3C]">Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={field}
            required
          />
        </label>

        {error && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !identifier.trim() || !password}
          className="w-full font-bold py-4 rounded-[14px] text-[16px] flex items-center justify-center gap-2 disabled:opacity-40 bg-forest text-white"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
          Sign in
        </button>
        <p className="text-[13px] text-[#6E6E73]">
          Staff accounts are created by FreshBite operations. Forgot your password? Ask your manager to reset it.
        </p>
      </form>
    </div>
  );
};
