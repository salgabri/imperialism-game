// A flag's or a crest's address from its pack (engine/markPacks.js): the chips' and the map banners' side.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { markHref, markPackOf, subscribeMarks, wantMarkPack } from '../engine/markPacks.js';

// How near the screen a lazy mark asks for its pack: about where a browser starts loading a lazy image.
const LAZY_MARGIN = '800px';

/**
 * → [ref, href]: the address mark `url` shows from now (markHref: its pack's copy, null while that loads, else its own
 * file), and a ref for the element that shows it. A mark waiting for its pack asks for it on mount, or, if `lazy`, once
 * the element comes near the screen, as a lazy image loads: a chip in a hidden step or far down a list asks for none,
 * so a pack is fetched only when something in it is shown. Null in, null out.
 */
export function useMark(url, { lazy = false } = {}) {
  const href = useSyncExternalStore(subscribeMarks, () => markHref(url), () => url ?? null);
  const pack = href === null ? markPackOf(url) : null;
  const ref = useRef(null);
  useEffect(() => {
    if (!pack) return undefined;
    const element = ref.current;
    if (!lazy || !element || typeof IntersectionObserver !== 'function') {
      wantMarkPack(pack);
      return undefined;
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      wantMarkPack(pack);
    }, { rootMargin: LAZY_MARGIN });
    observer.observe(element);
    return () => observer.disconnect();
  }, [pack, lazy]);
  return [ref, href];
}
