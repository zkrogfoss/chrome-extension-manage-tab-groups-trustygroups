// Sync across the user's computers (user, 2026-12-03): optional, through Chrome sync (chrome.storage.sync, signed-in Google profile).
// Sends nothing anywhere itself: Chrome carries the data. chrome.storage.local stays the copy the popup works from on every device.
// Sync layout: "order" (group ids), one "g:<id>" per group, "icons", "settings", one "p:<hash>" per icon picture ({ url, data }).
// Per device only (never synced): openGroup, syncOn.
const SYNC_KEY = "syncOn"; // local: true when this device syncs (off by default)
// Chrome's sync quotas (developer.chrome.com/docs/extensions/reference/api/storage, 2026-12-03): 102400 bytes in total and 8192 per
// item, measured as the JSON of the value plus the key. Kept with headroom, and enforced with sync off too, so turning it on always fits.
const SYNC_ITEM_MAX = 8000;
const SYNC_TOTAL_MAX = 96000;

// JSON with object keys sorted, for comparing: Chrome hands stored objects back with their keys sorted, so plain JSON.stringify of
// what was written and of what comes back differ (seen 2026-12-03: every echo of the popup's own write looked like another computer's).
const canonical = (value) => JSON.stringify(value, (_k, v) => (v && typeof v === "object" && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
const bytes = (text) => new TextEncoder().encode(text).length; // the docs don't say bytes or characters: bytes is the safe count

// A short, stable key for an icon address (FNV-1a): an address can be 2000 characters, too long to be part of a key.
function hashKey(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return (h >>> 0).toString(36);
}

// What would go to sync for this state: key -> value.
function syncItems(state) {
  const items = { order: state.groups.map((g) => g.id), icons: state.library, settings: state.settings };
  for (const g of state.groups) items[`g:${g.id}`] = g;
  for (const [url, data] of Object.entries(state.pictures ?? {})) items[`p:${hashKey(url)}`] = { url, data };
  return items;
}

// Size of every item and the total, plus what is over: [{ key, size }] for items over SYNC_ITEM_MAX.
function measure(items) {
  let total = 0;
  const over = [];
  for (const [key, value] of Object.entries(items)) {
    const size = bytes(key) + bytes(JSON.stringify(value));
    total += size;
    if (size > SYNC_ITEM_MAX) over.push({ key, size });
  }
  return { total, over, fits: !over.length && total <= SYNC_TOTAL_MAX };
}

// Why a state does not fit, in words, or "" when it fits.
function tooBig(state) {
  const m = measure(syncItems(state));
  if (m.fits) return "";
  const group = m.over.map((o) => state.groups.find((g) => `g:${g.id}` === o.key)).find(Boolean);
  if (group) return `${group.name} is full.`;
  if (m.over.length) return "The icon library is full.";
  return "Storage is full (the space Chrome sync allows). Remove some tabs or groups.";
}

// The synced state, or null when sync holds nothing yet. Order and group items may arrive at different moments from another
// computer: an id without its group is skipped, a group the order doesn't list yet is added at the end.
async function readSync() {
  const all = await chrome.storage.sync.get(null);
  const groupKeys = Object.keys(all).filter((k) => k.startsWith("g:"));
  if (!groupKeys.length && !("order" in all) && !("settings" in all)) return null;
  const order = Array.isArray(all.order) ? all.order.filter((id) => typeof id === "string") : [];
  const listed = order.map((id) => all[`g:${id}`]).filter(Boolean);
  const rest = groupKeys.sort().filter((k) => !order.includes(k.slice(2))).map((k) => all[k]);
  const pics = Object.keys(all).filter((k) => k.startsWith("p:")).map((k) => all[k]).filter((p) => p && typeof p === "object");
  return { raw: all, state: { groups: parseGroups([...listed, ...rest]), library: parseIcons(all.icons), settings: parseSettings(all.settings),
    pictures: parsePictures(Object.fromEntries(pics.map((p) => [p.url, p.data]))) } };
}

// Only the items that changed since `known` (what sync holds, key -> JSON) are written, in one set() call, and deleted groups and
// pictures go in one remove() call: sync allows 120 writes a minute, and a run of Alt+Up/Down presses must not use them up.
// Planned first, so the caller can record the new `known` before writing: onChanged then recognises the echo of its own write
// (an echo taken for another computer's change put back an older state, losing a picture saved just after; 2026-12-03).
function planSync(state, known) {
  const items = syncItems(state);
  const next = Object.fromEntries(Object.entries(items).map(([k, v]) => [k, canonical(v)]));
  const changed = Object.fromEntries(Object.entries(items).filter(([k]) => known[k] !== next[k]));
  const gone = Object.keys(known).filter((k) => (k.startsWith("g:") || k.startsWith("p:")) && !(k in next));
  return { next, changed, gone };
}

async function applySync({ changed, gone }) {
  recordOwn({ changed, gone });
  if (Object.keys(changed).length) await chrome.storage.sync.set(changed);
  if (gone.length) await chrome.storage.sync.remove(gone);
}

// Every value this popup has written to sync, as "key\0JSON" ("key\0" for a removal): an echo can arrive after later writes, so
// comparing with the last write alone took an older echo for another computer's change.
const ownWrites = new Set();
function recordOwn({ changed, gone }) {
  if (ownWrites.size > 2000) ownWrites.clear(); // a popup is short-lived; this only bounds a very long session
  for (const [key, value] of Object.entries(changed)) ownWrites.add(`${key}\0${canonical(value)}`);
  for (const key of gone) ownWrites.add(`${key}\0`);
}
const isOwnWrite = (changes) => Object.entries(changes)
  .every(([key, change]) => ownWrites.has(`${key}\0${"newValue" in change ? canonical(change.newValue) : ""}`));

const knownFrom = (raw) => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, canonical(v)]));
