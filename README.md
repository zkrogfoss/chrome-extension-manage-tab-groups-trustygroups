# TrustyGroups

Save tabs into groups you name (a client, a repo list, a project), then reopen a whole group in one click. A small popup, no account, nothing leaves your browser.

![TrustyGroups popup in light and dark theme](screenshots/readme-popup.png)

## Features

- **Named groups.** Mark the tab you are on into a group; the same name (any capitalisation) adds to the same group.
- **Open a whole group** in the window you are in, in the order of the list.
- **Sleeping tabs.** Keep a page in the group but leave it out when the group opens.
- **Reorder** by dragging, or with the keyboard. **Move** a tab to another group by dragging it onto that group's name.
- **Icons.** Each group shows the favicon of its first tab, or an icon you pick: four built-in shapes, or a favicon you pulled from any page.
- **Remembers the open group**, so the popup comes back the way you left it.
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

### Sleeping tabs

- The moon on a tab puts it to **sleep**: it stays in the group, dimmed, but **Open** leaves it out. Press the moon again to wake it. Clicking its address still opens it. When every tab of a group sleeps, Open is off.

### Order and moving

- **Reorder** the tabs of a group by dragging a row, or with **Alt+↑ / Alt+↓** on a focused address. Open uses that order.
- **Move** a tab to another group by dragging it onto that group's name (it goes to the end, and that group opens). A tab already in the target group stays where it is. Sleeping stays with the tab.

### Icons

- A group shows the favicon of its first tab by default, so it changes when you move another address to the top (the site's `/favicon.ico` when none was saved, a globe when that fails too).
- Click the icon to choose: the **pull** button, four built-in shapes (star, heart, bookmark, bolt), the site's icon, and the icons you pulled before. The chosen one has a faint orange background.
- **Pull** takes the icon of the page you are on, from any site, gives it to the group and keeps it in a library that every group can pick from (up to 50, kept until you remove the extension; the same icon is never listed twice). With a page that has no icon it tries the group's first page at `/favicon.ico`.

### Settings (the sliders icon)

- **Confirm before deleting a group** and **Confirm before removing a tab**: both on by default.
- **Keep the last group open**: on by default.
- **Export groups** writes `trustygroups.json` with your groups and the library of pulled icons. **Import groups** reads such a file and only adds: a group with the same name gets the tabs it doesn't have yet, other groups are added, nothing is removed or replaced. The file holds your page addresses and titles, so treat it like your bookmarks.
- The moon/sun button switches between light and dark.

Limits: 50 groups, 100 tabs per group.

## Privacy

No analytics, no account, and the extension's own code sends nothing anywhere. Saved in the browser's local extension storage, and only there: for each group its name (and the icon you chose for it: a built-in one or the address of a pulled favicon), for each tab in it the address, the page title, the address of its favicon and whether it sleeps, the library of pulled favicon addresses, which group was open last, plus the three settings switches (on or off). Nothing is read from a page; the extension has no content script and never looks at tabs you didn't mark. An exported file is written by you, to where you choose; nothing is uploaded.

One thing to know: the popup shows each group's favicon, and the browser loads that small image from the site's own address (without a referrer) when you open the popup. Choose one of the built-in icons for a group and nothing is loaded for it.

Permissions: `storage` keeps the groups; `activeTab` lets the popup read the address, title and favicon address of the tab you are on when you click the icon or use the shortcut.

## Files

| File | Job |
| --- | --- |
| `manifest.json` | Permissions (`storage`, `activeTab`) and the shortcut |
| `groups.js` | What is stored, and the checks every stored value goes through |
| `popup.html`, `popup.js` | The group list, the new-group box, settings, export and import |
| `popup.css`, `theme.js` | Shared look, light/dark toggle |
| `screenshots/` | Images for this page and the store listing (not part of the release zip) |

## License

Copyright (c) 2026 zkrogfoss. [MIT](LICENSE), without any warranty.
