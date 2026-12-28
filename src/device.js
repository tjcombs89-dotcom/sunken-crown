// What this device can take. Phones start on a lean path: no float buffers, no far city, fewer lights, smaller shadows.
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
const TIER = 'sunken-crown-tier', LIVE = 'sunken-crown-live';
const died = get(LIVE) === '1';      // still set from last time: the page went down while on screen
export const LITE = !!(window.__lite ?? (died || get(TIER) != null || matchMedia('(pointer:coarse)').matches));
export const saveTier = n => { if (LITE) put(TIER, n); };
export const firstTier = LITE ? Math.min(6, +(get(TIER) ?? 1) + (died ? 2 : 0)) : 0;
if (died) put(TIER, firstTier);
const live = on => put(LIVE, on ? '1' : null);
if (!window.__test) { live(!document.hidden); addEventListener('pagehide', () => live(false)); addEventListener('pageshow', () => live(true)); document.addEventListener('visibilitychange', () => live(!document.hidden)); }
// The test version: everything open, test buttons in the pause menu, and a save of its own. build-apps.sh sets the flag when TEST=1.
export const TEST = !!window.__unlocked;
