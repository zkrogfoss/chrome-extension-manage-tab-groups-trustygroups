// What the popup stores and how it is checked. Key "groups": a list of { id, name, icon? (built-in id or pulled address), archived?, tabs: [{ url, title, icon?, sleeping? }] }.
// Sends nothing anywhere. Everything read from storage goes through parseGroups, so a damaged or foreign value is ignored.
const GROUPS_KEY = "groups";
const SETTINGS_KEY = "settings"; // { confirmGroup, confirmTab, rememberOpen }: ask before deleting a group / removing a tab; reopen the last open group
const OPEN_KEY = "openGroup"; // id of the group that was open when the popup closed ("" = none), only kept while rememberOpen is on
const MAX_GROUPS = 50; // what reading storage keeps: the limits before sync, so groups saved under them are never cut
const MAX_TABS = 100;
// What adding allows (user, 2026-12-03: limits that fit Chrome sync, with about 3 pulled icons per group). store.js also checks bytes.
const LIMIT_GROUPS = 20;
const LIMIT_TABS = 25; // per group: about 300 bytes a tab fits one 8 KB sync item

const isAwake = (entry) => !entry.sleeping; // the tabs Open opens
// A group may carry one of these icon ids (drawn in popup.js); without one it shows the favicon of its first tab.
const GROUP_ICONS = ["star", "heart", "bookmark", "bolt"]; // four filled shapes (user, 2026-12-02)
const ICONS_KEY = "icons"; // the library of favicons the user pulled: a list of http(s) addresses, kept until the extension is removed
const MAX_ICONS = 60; // 3 per group at LIMIT_GROUPS

// Only ordinary web pages: opening javascript:, data: or browser-internal addresses from a saved list is never wanted.
const isSavable = (url) => typeof url === "string" && url.length <= 2000 && /^https?:\/\//i.test(url);
// What the list shows for a tab: the address as saved, query and all, without the http(s):// that every entry has.
// Two pages of one site often share a title and differ only in their parameters, so the address is the identity (also in addTab).
const displayUrl = (url) => url.replace(/^https?:\/\//i, "");
// One line per address in the list: a long one keeps its start (the site) and its end (the part that tells two pages apart,
// like ?mock=22) with a "…" between; the full address is in the tooltip and the accessible name.
// 50 characters is what fits the 400px popup in one line (42 fitted 364px); more and the CSS ellipsis cuts the end again.
const shortUrl = (text, max = 50) => (text.length <= max ? text
  : `${text.slice(0, Math.ceil((max - 1) * 0.6))}…${text.slice(-Math.floor((max - 1) * 0.4))}`);
const cleanName =(value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 40) : "");
const cleanTitle = (value, url) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 200) : url);

function parseTab(value) {
  if (!value || typeof value !== "object" || !isSavable(value.url)) return null;
  const tab = { url: value.url, title: cleanTitle(value.title, value.url) };
  if (isSavable(value.icon)) tab.icon = value.icon; // the favicon address the tab had when it was saved, shown by the popup
  if (value.sleeping === true) tab.sleeping = true; // kept in the group, but Open leaves it out (absent = awake)
  return tab;
}

// A list of valid groups: unknown shapes, empty names, repeated ids and bad tabs are dropped.
function parseGroups(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const groups = [];
  for (const item of value.slice(0, MAX_GROUPS)) {
    if (!item || typeof item !== "object") continue;
    const name = cleanName(item.name);
    if (!name || typeof item.id !== "string" || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    const tabs = (Array.isArray(item.tabs) ? item.tabs : []).slice(0, MAX_TABS).map(parseTab).filter(Boolean);
    const group = { id: item.id, name, tabs };
    if (GROUP_ICONS.includes(item.icon) || isSavable(item.icon)) group.icon = item.icon; // one of our ids, or a pulled favicon address; nothing else
    if (item.archived === true) group.archived = true; // out of the list, in the Archive section (absent = live)
    groups.push(group);
  }
  return groups;
}

// The pulled-favicon library: valid web addresses only, no repeats, at most MAX_ICONS.
function parseIcons(value) {
  return Array.isArray(value) ? [...new Set(value.filter(isSavable))].slice(0, MAX_ICONS) : [];
}

// Pictures of icons whose address only loads on one computer (user, 2026-12-03: a localhost icon showed a globe on the other laptop).
// Key "pictures": { icon address: "data:image/png;base64,..." }, local addresses only, at most MAX_PICTURES (about 1 KB each in sync).
const PICTURES_KEY = "pictures";
const MAX_PICTURES = 10;
function isLocal(url) { // localhost, *.local and private network addresses: they don't load on another computer
  let host;
  try { host = new URL(url).hostname; } catch { return false; }
  return host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "[::1]"
    || /^(127|10)\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
}
// PNG only, as Chrome's favicon copy gives it; an <img> never runs anything from a data: PNG.
const isPicture = (value) => typeof value === "string" && value.length <= 4000 && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(value);
function parsePictures(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([url, pic]) => isSavable(url) && isLocal(url) && isPicture(pic)).slice(0, MAX_PICTURES));
}

// The address every browser tries for a site's icon, whatever page of the site is saved.
const siteFavicon = (url) => new URL("/favicon.ico", url).href;

// Both confirmations are on unless the saved value is exactly false, so a missing or damaged value never turns a safety off.
function parseSettings(value) {
  const v = value && typeof value === "object" ? value : {};
  return { confirmGroup: v.confirmGroup !== false, confirmTab: v.confirmTab !== false, rememberOpen: v.rememberOpen !== false };
}

// Adds a tab to a group unless its address is already there. Returns "added", "duplicate" or "full".
function addTab(group, tab) {
  if (group.tabs.some((t) => t.url === tab.url)) return "duplicate";
  if (group.tabs.length >= LIMIT_TABS) return "full";
  group.tabs.push(parseTab(tab));
  return "added";
}
