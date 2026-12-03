// Sync across the user's computers (user, 2026-12-03): optional, through Chrome sync (chrome.storage.sync, signed-in Google profile).
// Sends nothing anywhere itself: Chrome carries the data. chrome.storage.local stays the copy the popup works from on every device.
// Sync layout: "order" (group ids), one "g:<id>" per group, "icons", "settings". Per device only (never synced): openGroup, syncOn.
const SYNC_KEY = "syncOn"; // local: true when this device syncs (off by default)
// Chrome's sync quotas (developer.chrome.com/docs/extensions/reference/api/storage, 2026-12-03): 102400 bytes in total and 8192 per
// item, measured as the JSON of the value plus the key. Kept with headroom, and enforced with sync off too, so turning it on always fits.
const SYNC_ITEM_MAX = 8000;
const SYNC_TOTAL_MAX = 96000;

const bytes = (text) => new TextEncoder().encode(text).length; // the docs don't say bytes or characters: bytes is the safe count

// What would go to sync for this state: key -> value.
function syncItems(state) {
  const items = { order: state.groups.map((g) => g.id), icons: state.library, settings: state.settings };
  for (const g of state.groups) items[`g:${g.id}`] = g;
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
  return { raw: all, state: { groups: parseGroups([...listed, ...rest]), library: parseIcons(all.icons), settings: parseSettings(all.settings) } };
}

// Writes only the items that changed since `known` (what sync holds, key -> JSON) in one set() call, and removes deleted groups in
// one remove() call: sync allows 120 writes a minute, and a run of Alt+Up/Down presses must not use them up. Returns the new `known`.
async function writeSync(state, known) {
  const items = syncItems(state);
  const next = Object.fromEntries(Object.entries(items).map(([k, v]) => [k, JSON.stringify(v)]));
  const changed = Object.fromEntries(Object.entries(items).filter(([k]) => known[k] !== next[k]));
  const gone = Object.keys(known).filter((k) => k.startsWith("g:") && !(k in next));
  if (Object.keys(changed).length) await chrome.storage.sync.set(changed);
  if (gone.length) await chrome.storage.sync.remove(gone);
  return next;
}

const knownFrom = (raw) => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, JSON.stringify(v)]));
