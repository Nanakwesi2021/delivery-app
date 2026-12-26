/**
 * Live vs demo.
 *
 * Live (the default): every app talks to the FreshBite API. Customers sign in with an
 * SMS code, pay through Paystack, and kitchen/driver/admin staff sign in with a password.
 *
 * Demo: the original investor walkthrough. Everything runs in the browser, all four apps
 * can be opened side by side, and "simulate" buttons drive the story. Turn it on with
 * VITE_DEMO_MODE=true at build time, or add ?demo=1 to any URL (?demo=0 turns it off).
 */
const DEMO_STORAGE_KEY = 'freshbite_demo_mode';

function resolveDemoMode(): boolean {
  if (typeof window === 'undefined') return import.meta.env.VITE_DEMO_MODE === 'true';
  try {
    const param = new URLSearchParams(window.location.search).get('demo');
    if (param === '1' || param === 'true') localStorage.setItem(DEMO_STORAGE_KEY, '1');
    if (param === '0' || param === 'false') localStorage.removeItem(DEMO_STORAGE_KEY);
    if (localStorage.getItem(DEMO_STORAGE_KEY) === '1') return true;
  } catch {
    // storage blocked: fall through to the build setting
  }
  return import.meta.env.VITE_DEMO_MODE === 'true';
}

export const IS_DEMO = resolveDemoMode();
export const IS_LIVE = !IS_DEMO;
