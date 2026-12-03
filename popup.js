// Popup: mark the current tab into a group you name, open a whole group in this window, remove tabs or groups.
// Sends nothing anywhere. Saved in chrome.storage.local under "groups" (see groups.js). DOM is built with createElement/textContent only.
const $ = (id) => document.getElementById(id);
const SVG_NS = "http://www.w3.org/2000/svg";
const ICONS = {
  add: "M12 5v14M5 12h14",
  open: "M7 17 17 7M7 7h10v10", // arrow up-right: opens the whole group (user's pick from the icon gallery, 2026-12-01; the box-and-arrow "external link" read as "new window")
  trash: "M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2",
  chevron: "M6 9l6 6 6-6",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z", // sleeping tabs (same shape as the header's dark-mode moon)
  refresh: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5",
  archive: "M3 4h18v4H3zM5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4", // a box: moves the group to the Archive section
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z", // shown when a group has no favicon to show
  // The ids in GROUP_ICONS (groups.js): the few icons a group can be given instead of its site's favicon.
  star: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.8 5.8 21.1 7 14.2 2 9.3l6.9-1z",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  heart:"M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z",
  bookmark: "M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 1.9 2z",
};

let groups = [];
let tab = null;        // the tab the popup was opened on, or null when it can't be saved (browser pages, new tab)
let settings = parseSettings(undefined); // replaced by what storage holds, in start()
let armed = null;      // key of the delete button that was clicked once and now asks "Delete?" ("g:<id>" or "t:<id>:<url>")
const expanded = new Set(); // ids of the groups whose tab list is shown: never more than one (user, 2026-12-01), see showOnly
const showOnly = (id) => { expanded.clear(); expanded.add(id); }; // an accordion: opening a group closes the others
let drag = null;       // { group, from } while a tab row is being dragged
let focusUrl = null;   // the address button to focus again after a keyboard move redraws the list
let dragGroup = null;  // the group whose row is being dragged
let focusGroup = null; // id of the group whose name button to focus again after a keyboard move
let picking = null;    // id of the group whose icon choices are shown
let library = [];      // favicon addresses the user pulled (ICONS_KEY), offered in every group's icon choices
let archiveOpen = false; // the Archive section's list is shown (a view state, not saved)
const live = () => groups.filter((g) => !g.archived); // the groups in the main list; archived ones still count toward the limits
let syncOn = false;    // this device syncs through Chrome sync (store.js)
let syncKnown = {};    // what sync holds, key -> JSON, so only changed items are written
let pictures = {};     // icon address -> data: PNG, for local icon addresses (PICTURES_KEY in groups.js)
const state = () => ({ groups, library, settings, pictures }); // everything that is saved and synced
const snapshot = () => JSON.stringify(state());
let savedState = snapshot(); // the last saved state, to put back a change that doesn't fit

function say(text, isErr = false) {
  $("note").textContent = text;
  $("note").className = isErr ? "err" : "";
  $("note").hidden = !text;
}

function icon(name, cls) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const solid = GROUP_ICONS.includes(name) ? "solid" : ""; // the group icons are filled shapes; the buttons' icons stay outlines
  if (cls || solid) svg.setAttribute("class", [cls, solid].filter(Boolean).join(" "));
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  return svg;
}

// The favicon of a page, or the globe when there is none or it fails to load. Chrome loads the image itself from the site's own
// address; the extension makes no request. no-referrer: the site isn't told which popup asked. A local address that doesn't load
// (its server runs on another computer) falls back to its saved picture, so a working address always wins.
function favicon(url, cls) {
  if (!url) return icon("globe", cls);
  const img = Object.assign(document.createElement("img"), { src: url, alt: "", referrerPolicy: "no-referrer" });
  if (cls) img.className = cls;
  img.addEventListener("error", () => {
    if (pictures[url] && img.src !== pictures[url]) img.src = pictures[url];
    else img.replaceWith(icon("globe", cls));
  });
  return img;
}

// Chrome's own copy of a page's icon (the "favicon" permission: developer.chrome.com/docs/extensions/how-to/ui/favicons), as a
// data: URL, or null. For a page it has no icon for, Chrome gives a default picture: recognised by asking for a page that can't
// have one. A function declaration: tests replace it.
async function faviconPicture(pageUrl) {
  const get = async (page) => {
    const blob = await (await fetch(chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(page)}&size=32`))).blob();
    return new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => resolve(null); r.readAsDataURL(blob); });
  };
  try {
    const [pic, none] = await Promise.all([get(pageUrl), get("http://no-icon.invalid/")]);
    return pic !== none && isPicture(pic) ? pic : null;
  } catch { return null; }
}

// The local icon addresses in use: pulled ones, group icons and tab icons. Pictures of anything else are dropped when saving.
function usedLocalIcons() {
  const used = new Set(library);
  for (const g of groups) {
    if (g.icon) used.add(g.icon);
    for (const t of g.tabs) if (t.icon) used.add(t.icon);
  }
  return new Set([...used].filter(isLocal));
}

// Takes pictures of local icons that have none yet, on a computer where Chrome has them (the page was visited here). Up to
// MAX_PICTURES, and only if they fit the sync space; without one, the address alone still works where its server runs.
async function catchPictures() {
  const used = usedLocalIcons();
  const pages = new Map(); // icon address -> a page that shows it
  const current = tab && parseTab(tab);
  if (current?.icon) pages.set(current.icon, current.url); // the page you are on first: a pulled icon comes from it
  for (const g of groups) for (const t of g.tabs) if (t.icon && !pages.has(t.icon)) pages.set(t.icon, t.url);
  const missing = [...pages].filter(([address]) => used.has(address) && !(address in pictures));
  if (!missing.length) return;
  const next = { ...pictures };
  for (const [address, page] of missing) {
    if (Object.keys(next).length >= MAX_PICTURES) break;
    const pic = await faviconPicture(page);
    if (pic) next[address] = pic;
  }
  if (Object.keys(next).length === Object.keys(pictures).length || tooBig({ ...state(), pictures: next })) return;
  pictures = next;
  render(); // an icon that already fell back to the globe gets its picture now
  await persist();
}

// What stands in front of a group's name: its chosen icon, else the favicon of its first tab.
// Always the first tab's, so moving another tab to the top changes the group's icon. A tab saved without a favicon address (before
// icons existed, or the page had none) gets the site's /favicon.ico instead, and the globe shows if that doesn't load either.
const siteIcon = (group) => group.tabs[0] && (group.tabs[0].icon ?? siteFavicon(group.tabs[0].url));
const isBuiltIn = (value) => GROUP_ICONS.includes(value);
const groupGlyph = (group, cls) => (isBuiltIn(group.icon) ? icon(group.icon, cls) : favicon(group.icon ?? siteIcon(group), cls));

async function setGroupIcon(group, id) { // id: a built-in id, a pulled address, or null for the site's own favicon
  if (id) group.icon = id; else delete group.icon;
  picking = null;
  await commit();
}

// Does this image address load? An <img> needs no host permission (a fetch() to another site would), and reading a site's
// <link rel=icon> would, so the popup can only try the one address every browser tries by default.
function imageLoads(src) { // a function declaration, not a const: a test replaces it, as routing /favicon.ico there is unreliable
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

// Pulls a favicon into the library and gives it to this group (user, 2026-12-01: "pull any favicon ... in the list forever").
// The page you are on supplies it (any site: its own favicon address); with none, the group's first page is tried at /favicon.ico.
// The library is a list of addresses in storage, newest first; picking one later is one click, and it stays until the extension goes.
async function pullIcon(group) {
  let fresh = tab ? parseTab(tab).icon : undefined; // undefined unless an http(s) address
  if (!fresh && group.tabs[0]) {
    const guess = siteFavicon(group.tabs[0].url);
    if (await imageLoads(guess)) fresh = guess;
  }
  if (!fresh) return say(group.tabs[0] ? `No icon found for ${new URL(group.tabs[0].url).host}.` : "This page has no icon to pull.", true);
  library = parseIcons([fresh, ...library]); // newest first; an address already there moves to the front
  await setGroupIcon(group, fresh); // saves the library too
}

function iconButton(name, label, onClick, disabled = false) {
  const b = Object.assign(document.createElement("button"), { type: "button", className: "icon-btn", title: label, disabled });
  b.setAttribute("aria-label", label);
  b.append(icon(name));
  b.addEventListener("click", onClick);
  return b;
}

async function persist() {
  const used = usedLocalIcons();
  pictures = Object.fromEntries(Object.entries(pictures).filter(([address]) => used.has(address))); // an icon no longer used takes its picture along
  savedState = snapshot();
  await chrome.storage.local.set({ [GROUPS_KEY]: groups, [ICONS_KEY]: library, [SETTINGS_KEY]: settings, [PICTURES_KEY]: pictures });
  if (!syncOn) return;
  const plan = planSync(state(), syncKnown);
  syncKnown = plan.next; // before writing: see isOwnWrite
  try { await applySync(plan); }
  catch (e) { // e.g. a quota: the local copy is kept, and the next change writes everything again
    syncKnown = {};
    say(`Saved here, not synced: ${e.message}`, true);
  }
}

// Puts back the last saved state (a change that didn't fit).
function restore() {
  const s = JSON.parse(savedState);
  groups = parseGroups(s.groups);
  library = parseIcons(s.library);
  settings = parseSettings(s.settings);
  pictures = parsePictures(s.pictures);
  showSettings();
}

// Every change goes through here: forget the "armed" delete, check it fits, redraw, then save. Redraw first: the old rows' handlers
// carry their old indexes, so a second keypress or click arriving while the save is still running must already find the new rows.
// The sync space is the limit with sync off too (user, 2026-12-03), so turning sync on never fails for size. A change that makes
// the data smaller always goes through, so groups saved before these limits can still be trimmed. Returns false when refused.
async function commit() {
  armed = null;
  picking = null;
  say(""); // an old message must not outlive the next change; errors are set again by the caller after this
  const problem = tooBig(state());
  if (problem && measure(syncItems(state())).total > measure(syncItems(JSON.parse(savedState))).total) {
    restore();
    render();
    say(problem, true);
    return false;
  }
  render();
  await persist();
  await catchPictures(); // a tab or pulled icon from a local page gets its picture
  return true;
}

async function addCurrent(group) {
  if (!tab) return say("This page can't be saved.", true);
  const result = addTab(group, tab);
  if (result === "duplicate") return say(`Already in ${group.name}.`);
  if (result === "full") return say(`${group.name} is full (${LIMIT_TABS} tabs).`, true);
  showOnly(group.id); // the new tab shows in the list: no "Added" message needed
  await commit();
}

async function create() {
  const name = cleanName($("name").value);
  if (!name) return say("Type a group name.", true);
  let group = groups.find((g) => g.name.toLowerCase() === name.toLowerCase()); // the same name means the same group
  if (group?.archived) delete group.archived; // an archived group of that name comes back, rather than getting the tab out of sight
  if (!group) {
    if (groups.length >= LIMIT_GROUPS) return say(`Up to ${LIMIT_GROUPS} groups${groups.length > live().length ? ", archived ones included" : ""}.`, true);
    group = { id: crypto.randomUUID(), name, tabs: [] };
    groups.push(group);
  }
  setField(false); // the field goes away again once the group exists (it clears the text too)
  if (!tab) {
    await commit(); // the group still gets made, just empty
    return say("This page can't be saved.", true);
  }
  await addCurrent(group);
}

async function openGroup(group) {
  const awake = group.tabs.filter(isAwake); // sleeping tabs stay in the group but do not open with it
  if (!awake.length) return;
  // In the window you are in, in the saved order. All open in the background and the first one is shown last: showing it first
  // moves focus to the page, Chrome closes the popup and its script stops, so only that one tab opened (user, 2026-12-02).
  const opened = [];
  for (const entry of awake) opened.push(await chrome.tabs.create({ url: entry.url, active: false }));
  await chrome.tabs.update(opened[0].id, { active: true });
  window.close();
}

// With the setting on, the first click only turns the trash button into "Delete?" and the second one runs; off, it runs at once.
function ask(key, confirmWanted, run) {
  if (confirmWanted && armed !== key) {
    armed = key;
    return render();
  }
  return run();
}

// The trash button, or the "Delete?" it turns into after one click.
function deleteButton(key, label, confirmWanted, run) {
  const go = () => ask(key, confirmWanted, run);
  if (armed !== key) return iconButton("trash", label, go);
  const sure = Object.assign(document.createElement("button"), { type: "button", className: "icon-btn armed", textContent: "Delete?" });
  sure.setAttribute("aria-label", `Confirm: ${label}`);
  sure.addEventListener("click", go);
  return sure;
}

async function removeGroup(group) {
  groups = groups.filter((g) => g !== group);
  await commit();
}

// Archive (user, 2026-12-03): a group leaves the list but is kept, and can be put back; Clear archive deletes all archived ones.
async function archiveGroup(group) {
  group.archived = true;
  expanded.delete(group.id);
  await commit();
}

async function putBack(group) {
  delete group.archived;
  await commit();
}

async function clearArchive() {
  groups = groups.filter((g) => !g.archived);
  archiveOpen = false;
  await commit();
}

function archivedRow(group) {
  const li = Object.assign(document.createElement("li"), { className: "a" });
  const back = Object.assign(document.createElement("button"), { type: "button", className: "back", textContent: "Put back" });
  back.setAttribute("aria-label", `Put back ${group.name}`);
  back.addEventListener("click", () => putBack(group));
  li.append(Object.assign(document.createElement("span"), { className: "label", textContent: group.name, title: group.name }),
    Object.assign(document.createElement("span"), { className: "count", textContent: String(group.tabs.length) }), back);
  return li;
}

// Shown only while something is archived (user, 2026-12-03). Clearing always asks once more, whatever the confirm switches say.
function renderArchive() {
  const old = groups.filter((g) => g.archived);
  if (!old.length) archiveOpen = false;
  $("archive").hidden = !old.length;
  $("archive-label").textContent = `Archive (${old.length})`;
  $("archive-btn").setAttribute("aria-expanded", String(archiveOpen));
  $("archived").hidden = !archiveOpen;
  $("archived").replaceChildren(...old.map(archivedRow));
  const sure = armed === "clear";
  $("clear").hidden = !archiveOpen;
  $("clear").textContent = sure ? `Delete ${old.length} for good?` : "Clear archive";
  $("clear").classList.toggle("armed", sure);
}
$("archive-btn").addEventListener("click", () => { archiveOpen = !archiveOpen; armed = null; render(); });
$("clear").addEventListener("click", () => ask("clear", true, clearArchive));

async function removeTab(group, entry) {
  group.tabs = group.tabs.filter((t) => t !== entry);
  await commit();
}

// Moves the tab at `from` so it ends up at index `to`. The saved order is the order Open uses.
async function moveTab(group, from, to) {
  if (to < 0 || to >= group.tabs.length || to === from) return;
  const [entry] = group.tabs.splice(from, 1);
  group.tabs.splice(to, 0, entry);
  focusUrl = entry.url;
  await commit();
}

async function toggleSleep(entry) {
  if (entry.sleeping) delete entry.sleeping; else entry.sleeping = true;
  await commit();
}

function clearDrop() {
  for (const row of document.querySelectorAll(".drop-before, .drop-after, .drop-into")) row.classList.remove("drop-before", "drop-after", "drop-into");
}

// Moves a tab from one group to another, to index `at` of the target. A tab already in the target (same address) stays where it is.
async function moveToGroup(source, from, target, at) {
  const entry = source.tabs[from];
  if (!entry) return;
  if (target.tabs.some((t) => t.url === entry.url)) return say(`Already in ${target.name}.`);
  if (target.tabs.length >= LIMIT_TABS) return say(`${target.name} is full (${LIMIT_TABS} tabs).`, true);
  source.tabs.splice(from, 1);
  target.tabs.splice(Math.min(at, target.tabs.length), 0, entry);
  showOnly(target.id); // show where it went (the source group closes)
  await commit();
}

// Group order (user, 2026-12-03): `groups` is the order shown and synced (`order`). Moves `group` to just before or after `target`
// in the whole list, archived groups included, so they keep their place relative to the others.
async function moveGroup(group, target, after) {
  if (group === target) return;
  groups.splice(groups.indexOf(group), 1);
  groups.splice(groups.indexOf(target) + (after ? 1 : 0), 0, group);
  focusGroup = group.id;
  await commit();
}

// A group's own row: a dragged tab from another group is appended to it (the outline shows which group gets it); a dragged group
// lands before or after it (the line shows where).
function groupDropHandlers(row, group) {
  const after = (e) => e.clientY >= row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2;
  row.draggable = true;
  row.addEventListener("dragstart", (e) => {
    if (drag) return; // a tab row inside started it
    dragGroup = group;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", group.name);
    row.classList.add("dragging");
  });
  row.addEventListener("dragend", () => { dragGroup = null; row.classList.remove("dragging"); clearDrop(); });
  row.addEventListener("dragover", (e) => {
    if (dragGroup) {
      if (dragGroup === group) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      clearDrop();
      row.classList.add(after(e) ? "drop-after" : "drop-before");
      return;
    }
    if (!drag || drag.group === group) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    clearDrop();
    row.classList.add("drop-into");
  });
  row.addEventListener("drop", (e) => {
    if (dragGroup) {
      e.preventDefault();
      const moved = dragGroup;
      dragGroup = null;
      clearDrop();
      moveGroup(moved, group, after(e));
      return;
    }
    if (!drag || drag.group === group) return;
    e.preventDefault();
    const { group: source, from } = drag;
    drag = null;
    clearDrop();
    moveToGroup(source, from, group, group.tabs.length);
  });
}

// Rows are draggable: within their group they reorder, onto another group's row or tabs they move there. The line shows where it lands.
function dragHandlers(item, group, index) {
  const before = (e) => e.clientY < item.getBoundingClientRect().top + item.getBoundingClientRect().height / 2;
  item.draggable = true;
  item.addEventListener("dragstart", (e) => {
    drag = { group, from: index };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", group.tabs[index].url);
    item.classList.add("dragging");
  });
  item.addEventListener("dragend", () => { drag = null; item.classList.remove("dragging"); clearDrop(); });
  item.addEventListener("dragover", (e) => {
    if (!drag) return;
    e.preventDefault(); // allows the drop
    e.dataTransfer.dropEffect = "move";
    clearDrop();
    item.classList.add(before(e) ? "drop-before" : "drop-after");
  });
  item.addEventListener("drop", (e) => {
    if (!drag) return;
    e.preventDefault();
    const insert = before(e) ? index : index + 1; // the slot between rows, counted before the dragged row is taken out
    const { group: source, from } = drag;
    drag = null;
    clearDrop();
    if (source === group) moveTab(group, from, insert > from ? insert - 1 : insert);
    else moveToGroup(source, from, group, insert);
  });
}

function groupRow(group) {
  const li = document.createElement("li");
  const row = document.createElement("div");
  row.className = "g";
  groupDropHandlers(row, group);
  const glyph = Object.assign(document.createElement("button"), { type: "button", className: "gicon", title: `Icon for ${group.name}` });
  glyph.setAttribute("aria-label", `Choose an icon for ${group.name}`);
  glyph.setAttribute("aria-expanded", String(picking === group.id));
  glyph.append(groupGlyph(group));
  glyph.addEventListener("click", () => { // a view change only: nothing to save
    picking = picking === group.id ? null : group.id;
    armed = null;
    render();
  });
  const toggle = Object.assign(document.createElement("button"), { type: "button", className: "name" });
  const shown = expanded.has(group.id);
  toggle.setAttribute("aria-expanded", String(shown));
  toggle.append(
    Object.assign(document.createElement("span"), { className: "label", textContent: group.name }),
    Object.assign(document.createElement("span"), { className: "count", textContent: String(group.tabs.length) }),
    icon("chevron", "chev"),
  );
  toggle.addEventListener("click", () => { // a view change only: nothing to save
    if (shown) expanded.delete(group.id); else showOnly(group.id);
    armed = null;
    render();
  });
  toggle.dataset.id = group.id;
  toggle.addEventListener("keydown", (e) => { // the keyboard way to reorder groups, like tabs: Alt+Up / Alt+Down past the next shown group
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const shownGroups = live();
    const next = shownGroups[shownGroups.indexOf(group) + (e.key === "ArrowUp" ? -1 : 1)];
    if (next) moveGroup(group, next, e.key === "ArrowDown");
  });
  row.append(
    glyph,
    toggle,
    iconButton("add", `Add this tab to ${group.name}`, () => addCurrent(group), !tab),
    iconButton("open", `Open ${group.name}`, () => openGroup(group), !group.tabs.some(isAwake)),
    iconButton("archive", `Archive ${group.name}`, () => archiveGroup(group)),
  );
  row.append(deleteButton(`g:${group.id}`, `Delete ${group.name}`, settings.confirmGroup, () => removeGroup(group)));
  li.append(row);

  if (picking === group.id) { // the choices: pull first, then the site's own favicon, the built-in icons, and the pulled library
    const choices = document.createElement("div");
    choices.className = "choices";
    const pull = Object.assign(document.createElement("button"), { type: "button", className: "choice", title: "Pull the icon of the page you are on" });
    pull.setAttribute("aria-label", `Pull the icon of this page into ${group.name}`);
    pull.append(icon("refresh"));
    pull.addEventListener("click", () => pullIcon(group));
    choices.append(pull); // first in the row (user, 2026-12-01)
    // Built-in shapes first, then the favicons: the site's own, then the pulled ones at the end (user, 2026-12-02).
    // A pulled icon that is the site's own is not listed twice: the site's button stands for both (and is the marked one for either).
    const own = siteIcon(group);
    const options = [...GROUP_ICONS.map((id) => [id, id]), [null, `Use the site's icon`],
      ...library.filter((address) => address !== own).map((address) => [address, `Pulled icon from ${new URL(address).host}`])];
    for (const [id, label] of options) {
      const b = Object.assign(document.createElement("button"), { type: "button", className: "choice", title: label });
      b.setAttribute("aria-label", label);
      b.setAttribute("aria-pressed", String(id === null ? (group.icon ?? null) === null || group.icon === own : group.icon === id));
      b.append(isBuiltIn(id) ? icon(id) : favicon(id ?? siteIcon(group)));
      b.addEventListener("click", () => setGroupIcon(group, id));
      choices.append(b);
    }
    li.append(choices);
  }

  if (shown) {
    const list = document.createElement("ul");
    list.className = "tabs";
    for (const [index, entry] of group.tabs.entries()) {
      const item = document.createElement("li");
      item.className = "t";
      dragHandlers(item, group, index);
      // The address, with its parameters, is what identifies a tab; the page title is only in the tooltip.
      const address = Object.assign(document.createElement("button"), { type: "button", className: "title", textContent: shortUrl(displayUrl(entry.url)) });
      address.setAttribute("aria-label", displayUrl(entry.url)); // the shortened text must not become the name a screen reader gets
      address.title = `${entry.title}\n${entry.url}`;
      address.dataset.url = entry.url;
      address.addEventListener("click", () => chrome.tabs.create({ url: entry.url }));
      address.addEventListener("keydown", (e) => { // the keyboard way to reorder: Alt+Up / Alt+Down
        if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault();
        moveTab(group, index, index + (e.key === "ArrowUp" ? -1 : 1));
      });
      // The moon puts a tab to sleep (user, 2026-12-02): it stays in the group, but Open leaves it out. Pressed = asleep, the address dims.
      const sleep = iconButton("moon", entry.sleeping ? `Wake ${displayUrl(entry.url)}: open it with ${group.name}` : `Let ${displayUrl(entry.url)} sleep: don't open it with ${group.name}`,
        () => toggleSleep(entry));
      sleep.setAttribute("aria-pressed", String(!!entry.sleeping));
      item.classList.toggle("asleep", !!entry.sleeping);
      item.append(address, sleep, deleteButton(`t:${group.id}:${entry.url}`, `Remove ${displayUrl(entry.url)} from ${group.name}`,
        settings.confirmTab, () => removeTab(group, entry)));
      list.append(item);
    }
    li.append(list);
  }
  return li;
}

// With "Keep the last group open" on (the default), the group that is open is saved, so the next time the popup opens it is open again.
// Written only when it changed; off, nothing stays saved.
let savedOpen = "";
function rememberOpen() {
  const id = settings.rememberOpen ? [...expanded][0] ?? "" : "";
  if (id === savedOpen) return;
  savedOpen = id;
  chrome.storage.local.set({ [OPEN_KEY]: id });
}

function render() {
  rememberOpen();
  $("groups").replaceChildren(...live().map(groupRow));
  $("empty").hidden = live().length > 0;
  if (!live().length) setField(true, false); // with no group the field is the only way in, so it is always shown
  renderArchive();
  if (focusUrl) { // after a keyboard move the redrawn button must keep the focus, or a second keypress would go nowhere
    [...document.querySelectorAll(".t .title")].find((b) => b.dataset.url === focusUrl)?.focus();
    focusUrl = null;
  }
  if (focusGroup) {
    [...document.querySelectorAll(".g .name")].find((b) => b.dataset.id === focusGroup)?.focus();
    focusGroup = null;
  }
}

function showSettings() { // puts the saved switches on screen
  $("confirmGroup").checked = settings.confirmGroup;
  $("confirmTab").checked = settings.confirmTab;
  $("rememberOpen").checked = settings.rememberOpen;
}

async function start() {
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  tab = active && isSavable(active.url) ? { url: active.url, title: active.title, icon: active.favIconUrl } : null; // icon: parseTab drops it unless it is an http(s) address
  const stored = await chrome.storage.local.get([GROUPS_KEY, SETTINGS_KEY, ICONS_KEY, OPEN_KEY, SYNC_KEY, PICTURES_KEY]);
  groups = parseGroups(stored[GROUPS_KEY]);
  library = parseIcons(stored[ICONS_KEY]);
  settings = parseSettings(stored[SETTINGS_KEY]);
  pictures = parsePictures(stored[PICTURES_KEY]);
  savedState = snapshot();
  showSettings();
  syncOn = stored[SYNC_KEY] === true;
  $("syncOn").checked = syncOn;
  if (syncOn) {
    const remote = await readSync();
    if (remote) await adopt(remote);
    else { syncKnown = {}; await persist(); } // sync holds nothing (emptied in Chrome's settings): this computer's copy goes up
  }
  savedOpen = typeof stored[OPEN_KEY] === "string" ? stored[OPEN_KEY] : "";
  if (settings.rememberOpen && groups.some((g) => g.id === savedOpen)) showOnly(savedOpen); // a deleted group is simply not found
  render();
  await catchPictures(); // icons saved before pictures existed, on the computer that has them
}

// Settings panel: opens under the header; each switch saves as soon as it is flipped.
$("settings-btn").addEventListener("click", () => {
  const open = !$("settings").classList.contains("open");
  $("settings").classList.toggle("open", open);
  $("settings").inert = !open; // closed switches must not take focus
  $("settings-btn").setAttribute("aria-expanded", String(open));
});
for (const field of ["confirmGroup", "confirmTab", "rememberOpen"]) {
  $(field).addEventListener("change", async () => {
    settings = { ...settings, [field]: $(field).checked };
    armed = null;
    render();
    await persist(); // the switches sync too
  });
}

// Takes the synced state as this computer's own: the popup and the local copy follow it.
async function adopt(remote) {
  syncKnown = knownFrom(remote.raw);
  ({ groups, library, settings, pictures } = remote.state);
  savedState = snapshot();
  showSettings();
  await chrome.storage.local.set({ [GROUPS_KEY]: groups, [ICONS_KEY]: library, [SETTINGS_KEY]: settings, [PICTURES_KEY]: pictures });
}

// Turning sync on adds this computer's groups to what sync already holds, the same way an import adds (same name merges, nothing is
// removed); the synced switches win. Refused, and nothing changes, when the result would not fit. Off: this computer keeps its copy and
// stops following; sync keeps the data for the other computers.
$("syncOn").addEventListener("change", async () => {
  armed = null;
  const refuse = (text) => { $("syncOn").checked = false; say(text, true); };
  if (!$("syncOn").checked) {
    syncOn = false;
    await chrome.storage.local.set({ [SYNC_KEY]: false });
    return say("Sync is off on this computer. Your groups stay here.");
  }
  let remote;
  try { remote = await readSync(); } catch (e) { return refuse(`Sync isn't available: ${e.message}`); }
  const next = remote ? structuredClone(remote.state) : structuredClone(state());
  if (remote) {
    const { dropped } = mergeGroups(next.groups, groups);
    if (dropped) return refuse(`${dropped} of your tabs or groups don't fit the limits (${LIMIT_GROUPS} groups, ${LIMIT_TABS} tabs each). Remove some, then turn sync on.`);
    next.library = parseIcons([...next.library, ...library]);
    next.pictures = parsePictures({ ...pictures, ...next.pictures });
  }
  const problem = tooBig(next);
  if (problem) return refuse(problem);
  syncOn = true;
  ({ groups, library, settings, pictures } = next);
  showSettings();
  syncKnown = remote ? knownFrom(remote.raw) : {};
  await chrome.storage.local.set({ [SYNC_KEY]: true });
  render();
  await persist();
  if ($("note").className !== "err") say("Syncing with your other computers.");
});

// Another computer's change arriving while the popup is open. This popup's own writes come back here too and are skipped.
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "sync" || !syncOn || isOwnWrite(changes)) return;
  const remote = await readSync();
  if (!remote || canonical(remote.state) === canonical(state())) return;
  await adopt(remote);
  render();
});

// Adds `incoming` groups to `list`: a group with the same name (any case) gets the tabs it doesn't have yet, other groups are added
// with a fresh id (the incoming id could clash). Nothing is removed. Returns how many things were added and how many didn't fit.
function mergeGroups(list, incoming) {
  let changed = 0;
  let dropped = 0;
  for (const item of incoming) {
    let group = list.find((g) => g.name.toLowerCase() === item.name.toLowerCase());
    if (!group) {
      if (list.length >= LIMIT_GROUPS) { dropped++; continue; }
      group = { id: crypto.randomUUID(), name: item.name, tabs: [] };
      if (item.icon) group.icon = item.icon;
      if (item.archived) group.archived = true;
      list.push(group);
      changed++;
    }
    for (const entry of item.tabs) {
      const result = addTab(group, entry);
      if (result === "added") changed++;
      else if (result === "full") dropped++;
    }
  }
  return { changed, dropped };
}

// Export / import (user, 2026-12-02): one JSON file with the groups and the pulled-icon library. Import adds to what is there: a group
// with the same name gets the tabs it does not have yet, other groups are added, nothing is removed or replaced. No new permission.
async function exportGroups() {
  const data = { app: "TrustyGroups", version: 1, settings, groups, icons: library, pictures }; // not which group is open: that is per device
  const text = JSON.stringify(data, null, 2);
  // A plain download, to the browser's download folder. A Save As dialog (showSaveFilePicker) was tried on 2026-12-02 and dropped: in a real
  // popup the file was not written (Chrome closes the popup when the dialog takes the focus, so the script stops before it writes).
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: "trustygroups.json" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importGroups(file) {
  const bad = () => say("That file isn't a TrustyGroups export.", true);
  if (file.size > 5_000_000) return bad(); // a real export is a few KB
  let data;
  try { data = JSON.parse(await file.text()); } catch { return bad(); }
  const incoming = parseGroups(Array.isArray(data) ? data : data?.groups); // everything goes through the same checks as storage
  const hasSettings = !!data?.settings && typeof data.settings === "object" && !Array.isArray(data.settings);
  if (!incoming.length && !hasSettings) return bad(); // an export from a browser with no groups still carries the switches
  const { changed, dropped } = mergeGroups(groups, incoming);
  const before = JSON.stringify({ library, settings, pictures });
  library = parseIcons([...library, ...parseIcons(data?.icons)]);
  pictures = parsePictures({ ...pictures, ...parsePictures(data?.pictures) }); // unused ones are dropped again when saved
  // The file's switches replace this browser's (the one thing import does not only add): they are a choice, not a list.
  if (hasSettings) {
    settings = parseSettings(data.settings);
    showSettings();
  }
  const didntFit = `${dropped} of its tabs or groups didn't fit (${LIMIT_GROUPS} groups, ${LIMIT_TABS} tabs each).`;
  if (!changed && JSON.stringify({ library, settings, pictures }) === before) return say(dropped ? didntFit : "Nothing new in that file.", !!dropped);
  if (await commit() && dropped) say(didntFit, true); // commit() refuses the whole import when it doesn't fit the sync space
}

$("export").addEventListener("click", exportGroups);
$("import").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", async () => {
  const [file] = $("file").files;
  $("file").value = ""; // so the same file can be picked again
  if (file) await importGroups(file);
});

// The name field is hidden while groups exist (user, 2026-12-02): the accent button in the header shows it, and it hides again after
// a group is made, on Escape, or when the button is pressed again. It never takes the focus on its own (no autofocus).
function setField(show, focus = true) {
  if (!show && !live().length) return; // nothing to go back to
  $("main").hidden = !show;
  $("new-btn").setAttribute("aria-expanded", String(show));
  if (show && focus) $("name").focus();
  if (!show) $("name").value = "";
}
$("new-btn").addEventListener("click", () => setField($("main").hidden));
$("name").addEventListener("keydown", (e) => {
  if (e.key === "Enter") create();
  else if (e.key === "Escape") { e.preventDefault(); setField(false); } // preventDefault: Escape would also close the popup
});
start();
