# TrustyGroups

Save tabs into groups you name (a client, a repo list, a project), then reopen a whole group in one click. A small popup, no account, no server: your groups stay in your browser, and sync to your other computers through Chrome sync only if you turn that on.

![TrustyGroups popup in light and dark theme](screenshots/readme-popup.png)

## Features

- **Named groups.** Mark the tab you are on into a group; the same name (any capitalisation) adds to the same group.
- **Open a whole group** in the window you are in, in the order of the list.
- **Sleeping tabs.** Keep a page in the group but leave it out when the group opens.
- **Archive** a group out of the list, put it back later, or clear the archive.
- **Reorder** tabs and groups by dragging, or with the keyboard. **Move** a tab to another group by dragging it onto that group's name.
- **Icons.** Each group shows the favicon of its first tab, or an icon you pick: four built-in shapes, or a favicon you pulled from any page.
- **Remembers the open group**, so the popup comes back the way you left it.
- **Sync** between your computers through Chrome sync (optional, off by default).
- **Export and import** one file, to back up or to move groups to another browser or profile.
- **Light and dark**, a keyboard shortcut, and every delete asks first (you can turn that off).
- **Private.** No account, no analytics, no content script, nothing read from the pages you browse.

![The icon picker next to the settings with export and import](screenshots/readme-icons-and-backup.png)

## Install (Chrome or Brave)

1. Open `chrome://extensions` (Brave: `brave://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and choose this folder.

## Use

### Groups

- Click the icon or press **⌥⇧G** (Alt+Shift+G on Windows and Linux). The shortcut can be changed in the browser's shortcut settings.
- Press the orange **folder-plus** button in the header, type a name and press **Enter**: the group is created and the tab you are on goes into it. The name field only shows while you need it: it hides again after the group is made, or on **Esc**. With no group yet it is always shown.
- **+** on a group adds the current tab to it. The same page is never added twice.
- Only web pages (`http` and `https`) can be saved. Browser pages such as `chrome://extensions` can't.
- The trash icon on a group, or on a tab in its list, asks once more ("Delete?") before deleting. Deleting a group does not close its tabs.

### Opening

- **Open** (the arrow icon) opens every tab of the group in the window you are in, in the order of the list. The first one is shown, the rest open in the background. Tabs that sleep stay closed.
- Click a group's name to see its tabs by address (one group is open at a time), parameters included (`localhost:8000/where-to-buy` and `localhost:8000/where-to-buy?mock=22` are two tabs). Click an address to open just that tab. Hover to see the page title. Long addresses are shortened in the middle, so the start and the end both show.
- The popup remembers which group was open when you closed it, and shows it open next time (**Keep the last group open** in the settings, on by default).

### Archive

- The box icon on a group **archives** it: it leaves the list but keeps its tabs. **Archive (n)** under the list shows the archived groups; **Put back** returns one to the list. The section only shows while something is archived.
- **Clear archive** deletes every archived group for good, after asking once more. Typing the name of an archived group as a new group puts that group back.
- Archived groups count toward the limits below and sync like the others.

### Sleeping tabs

- The moon on a tab puts it to **sleep**: it stays in the group, dimmed, but **Open** leaves it out. Press the moon again to wake it. Clicking its address still opens it. When every tab of a group sleeps, Open is off.

### Order and moving

- **Reorder** the tabs of a group by dragging a row, or with **Alt+↑ / Alt+↓** on a focused address. Open uses that order.
- **Reorder groups** the same way: drag a group's row above or below another, or press **Alt+↑ / Alt+↓** on a focused group name.
- **Move** a tab to another group by dragging it onto that group's name (it goes to the end, and that group opens). A tab already in the target group stays where it is. Sleeping stays with the tab.

### Icons

- A group shows the favicon of its first tab by default, so it changes when you move another address to the top (the site's `/favicon.ico` when none was saved, a globe when that fails too).
- Click the icon to choose: the **pull** button, four built-in shapes (star, heart, bookmark, bolt), the site's icon, and the icons you pulled before. The chosen one has a faint orange background.
- Icons from local addresses (`localhost`, `*.local`, your home or office network) only load where that server runs. So TrustyGroups also keeps a small picture of them (up to 10, about 1 KB each), taken from Chrome's own copy of the icon on the computer where you visited the page. Another computer shows the picture when the address doesn't load there.
- **Pull** takes the icon of the page you are on, from any site, gives it to the group and keeps it in a library that every group can pick from (up to 60, kept until you remove the extension; the same icon is never listed twice). With a page that has no icon it tries the group's first page at `/favicon.ico`.

### Settings (the sliders icon)

- **Confirm before deleting a group** and **Confirm before removing a tab**: both on by default.
- **Keep the last group open**: on by default.
- **Sync via Chrome sync (your Google account)**: off by default. Turn it on in each browser where you are signed in to Chrome with the same Google account (and Chrome sync is on): the groups, the icon library and the three switches above then follow you; which group is open stays per computer. The first time, this computer's groups are added to what is already synced, the same way an import adds. Turning it off keeps the groups on this computer and stops following. If two computers change the same thing at nearly the same moment, one of the two changes may be lost.
- **Export groups** writes `trustygroups.json` with your groups, the library of pulled icons and the three switches. Icons are saved as addresses, not pictures, so a favicon shows on another computer only if its address can be reached there (a `localhost` one won't). **Import groups** reads such a file and adds: a group with the same name gets the tabs it doesn't have yet, other groups are added, nothing is removed. The switches in the file replace the ones in this browser. The file holds your page addresses and titles, so treat it like your bookmarks.
- The moon/sun button switches between light and dark.

Limits: 20 groups, 25 tabs per group, and everything together must fit the space Chrome sync gives an extension (about 100 KB; a
typical tab takes about 300 bytes). They hold with sync off too, so turning sync on never fails for size. When a change doesn't fit,
the popup says so and nothing changes. Groups saved under the older limits (50 groups, 100 tabs) keep everything; you can still remove
from them.

## Privacy

No analytics, no account, and the extension's own code sends nothing anywhere. Saved in the browser's local extension storage (and, only with **Sync via Chrome sync** on, also in Chrome sync, which Chrome carries through your Google account to your other signed-in browsers; which group was open stays local): for each group its name, whether it is archived (and the icon you chose for it: a built-in one or the address of a pulled favicon), for each tab in it the address, the page title, the address of its favicon and whether it sleeps, the library of pulled favicon addresses, small pictures of icons from local addresses (up to 10), which group was open last, the three settings switches (on or off), and whether sync is on for this computer. Nothing is read from a page; the extension has no content script and never looks at tabs you didn't mark. An exported file is written by you, to where you choose; nothing is uploaded.

One thing to know: the popup shows each group's favicon, and the browser loads that small image from the site's own address (without a referrer) when you open the popup. Choose one of the built-in icons for a group and nothing is loaded for it.

Permissions: `storage` keeps the groups (and syncs them when you turn sync on); `activeTab` lets the popup read the address, title and favicon address of the tab you are on when you click the icon or use the shortcut; `favicon` lets it read Chrome's own copy of a page's icon, used only for icons from local addresses (Chrome shows "Read the icons of the websites you visit" for it).

## Files

| File | Job |
| --- | --- |
| `manifest.json` | Permissions (`storage`, `activeTab`, `favicon`) and the shortcut |
| `groups.js` | What is stored, and the checks every stored value goes through |
| `store.js` | Optional sync: what goes to Chrome sync, and the size limits |
| `popup.html`, `popup.js` | The group list, the new-group box, settings, export and import |
| `popup.css`, `theme.js` | Shared look, light/dark toggle |
| `screenshots/` | Images for this page and the store listing (not part of the release zip) |

## License

Copyright (c) 2026 zkrogfoss. [MIT](LICENSE), without any warranty.
