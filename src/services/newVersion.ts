const KEY = 'freshbite_reloaded_at';

/**
 * After a deploy, an app that was already open may ask for a part of the old version that the
 * site no longer has. Loading the new version fixes it. At most once a minute, so a real
 * outage does not turn into endless reloading. The bag and sign-in are kept.
 */
export function reloadOnOldVersion(reload = () => window.location.reload()) {
  window.addEventListener('vite:preloadError', (event) => {
    let last = 0;
    try {
      last = Number(sessionStorage.getItem(KEY)) || 0;
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return; // cannot remember having reloaded, so do not risk a loop
    }
    event.preventDefault();
    reload();
  });
}
