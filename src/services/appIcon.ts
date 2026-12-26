import { registerPlugin } from '@capacitor/core';
import { isNative, platform } from './native';

export const APP_ICONS = [
  { id: 'classic', name: 'Classic' },
  { id: 'fresh', name: 'Fresh green' },
  { id: 'light', name: 'Light' },
  { id: 'pepper', name: 'Pepper red' },
  { id: 'gold', name: 'Gold' }
] as const;
export type AppIconId = (typeof APP_ICONS)[number]['id'];

export const iconUrl = (id: AppIconId) => `/icons/${id}.png`;

/** iPhone app: see AppIconPlugin in ios/App/App/AppDelegate.swift. */
const Native = registerPlugin<{ set(o: { name: string }): Promise<void> }>('AppIcon');
const KEY = 'freshbite_app_icon';

/** Kept per device: a phone's home screen belongs to the phone, not the account. */
export function getAppIcon(): AppIconId {
  try {
    const saved = localStorage.getItem(KEY);
    return APP_ICONS.find((i) => i.id === saved)?.id ?? 'classic';
  } catch {
    return 'classic';
  }
}

function applyToPage(id: AppIconId) {
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((link) => {
    link.type = 'image/png';
    link.href = iconUrl(id);
  });
}

export async function setAppIcon(id: AppIconId) {
  if (isNative && platform === 'ios') await Native.set({ name: `AppIcon-${id}` });
  else applyToPage(id);
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* lasts until the page closes */
  }
}

/** Website: put the chosen icon back after a reload. The iPhone remembers by itself. */
export function restoreAppIcon() {
  if (!isNative && getAppIcon() !== 'classic') applyToPage(getAppIcon());
}
