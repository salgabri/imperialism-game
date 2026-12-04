// AdSense: Google's script and the banner unit (components/AdSlot.jsx). Real ads stay off until VITE_ADSENSE_CLIENT
// names a publisher (README "Advertising"). Placeholders show where each banner goes, without any request to Google:
// on any build when the address carries ?ads=preview, and on a dev server with a publisher unless VITE_ADSENSE_TEST=on.

// The esbuild test bundles have no import.meta.env.
const env = import.meta.env || {};

export const AD_CLIENT = env.VITE_ADSENSE_CLIENT || null;
/** The display ad unit behind every banner; each placement sets its exact size (AdSlot `size`). */
export const AD_SLOT = (AD_CLIENT && env.VITE_ADSENSE_SLOT) || null;
/** Test requests: the display unit sends data-adtest. */
export const AD_TEST = !!AD_CLIENT && env.VITE_ADSENSE_TEST === 'on';
const SCRIPT_URL = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

/**
 * The side columns' banner (Ledger, Chronicle). A 300×250 where the window leaves the lists beside it room: off a phone
 * and at least 900px tall, as a maximised browser on a 1080p screen is. Elsewhere a 320×100, under half the height, so
 * laptops and tablets keep their activity rows and fallen wall, and a phone's banner ends above its bottom bar. Where
 * even that has no room (a phone with its browser bars showing, a window under 640px tall) ad-slot.css hides the slot.
 */
export const SIDE_AD_SIZES = [
  { media: '(min-width:700px) and (min-height:900px)', size: [300, 250] },
  { size: [320, 100] },
];

/**
 * The size of the first entry whose `media` query matches `win`; an entry without one always matches. Without
 * matchMedia (a server render, the tests) the first entry's. AdSlot calls it once, as the slot mounts.
 */
export function pickAdSize(sizes, win = globalThis.window) {
  if (typeof win?.matchMedia !== 'function') return sizes[0].size;
  return (sizes.find(entry => !entry.media || win.matchMedia(entry.media).matches) || sizes[sizes.length - 1]).size;
}

/** How banners show, set once by loadAds before the first render: 'off', 'preview' (placeholders) or 'live'. */
export let adsMode = 'off';

/**
 * Called once from main.jsx. Sets <html data-ads>, which ad-slot.css reads: "preview", "live" once the script is added,
 * or "blocked" when it fails to load (an ad blocker, offline).
 */
export function loadAds(doc = globalThis.document) {
  if (!doc || adsMode !== 'off') return;
  const root = doc.documentElement;
  const asked = new URLSearchParams(doc.defaultView?.location?.search || '').get('ads') === 'preview';
  if (asked || (AD_CLIENT && env.DEV && !AD_TEST)) {
    adsMode = root.dataset.ads = 'preview';
    return;
  }
  if (!AD_CLIENT) return;
  const win = doc.defaultView;
  win.adsbygoogle = win.adsbygoogle || [];
  const script = doc.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `${SCRIPT_URL}?client=${encodeURIComponent(AD_CLIENT)}`;
  script.addEventListener('error', () => { root.dataset.ads = 'blocked'; });
  adsMode = root.dataset.ads = 'live';
  doc.head.append(script);
}

/**
 * Queues one freshly mounted <ins class="adsbygoogle"> for an ad. Google fills the first unfilled unit in the page, which
 * is the right one because the game shows at most one: the setup rail's, the Ledger's or the Chronicle's.
 */
export function fillAdUnit(win = globalThis.window) {
  if (adsMode !== 'live' || !win) return;
  // An ad blocker can swap adsbygoogle for a stub that throws.
  try { win.adsbygoogle.push({}); } catch { /* no ad, nothing else to do */ }
}
