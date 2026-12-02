# TrustyGroups

Mark tabs into groups you name (a client, a repo list, a project), then reopen a whole group in one click.

## Install (Chrome or Brave)

1. Open `chrome://extensions` (Brave: `brave://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and choose this folder.

## Use

- Click the icon or press **⌥⇧G** (Alt+Shift+G on Windows and Linux).
- Type a group name and press **Enter** (no button): the group is created and the tab you are on goes into it. A name that already exists (any capitalisation) adds to that group.
- **+** on a group adds the current tab to it. The same page is never added twice.
- **Open** (the arrow icon) opens every tab of the group in the window you are in, in the order of the list. The first one is shown, the rest open in the background.
- **Reorder** the tabs of a group by dragging a row, or with **Alt+↑ / Alt+↓** on a focused address. Open uses that order.
- **Move** a tab to another group by dragging it onto that group's name (it goes to the end, and that group opens). A tab already in the target group stays where it is.
- Click a group's name to see its tabs by address (one group is open at a time), parameters included (`localhost:8000/where-to-buy` and `localhost:8000/where-to-buy?mock=22` are two tabs). Click an address to open it; the trash icon removes it from the group. The page title shows when you hover.
- Each group shows an icon before its name: the favicon of its first tab by default, so it changes when you move another address to the top (the site's `/favicon.ico` when none was saved, a globe when that fails too). Click it to choose the site's icon, one of four built-in ones, or a pulled one. The arrows button **pulls** the icon of the page you are on, from any site, gives it to the group and keeps it in a library that every group can pick from (up to 50, kept until you remove the extension). With a page that has no icon it tries the group's first page at `/favicon.ico`.
- The trash icon on a group, or on a tab in its list, asks once more ("Delete?") before deleting. Deleting a group does not close its tabs.
- The sliders icon in the header opens the settings: two switches turn that question off for groups and for tabs. Both are on by default.
- Only web pages (`http` and `https`) can be saved. Browser pages such as `chrome://extensions` can't.
- The moon/sun button switches between light and dark. The shortcut can be changed in the browser's shortcut settings.

Limits: 50 groups, 100 tabs per group.

## Privacy

No analytics, no account, and the extension's own code sends nothing anywhere. Saved in the browser's local extension storage, and only there: for each group its name (and the icon you chose for it: a built-in one or the address of a pulled favicon), for each tab in it the address, the page title and the address of its favicon, the library of pulled favicon addresses, plus the two settings switches (on or off). Nothing is read from a page; the extension has no content script and never looks at tabs you didn't mark.

One thing to know: the popup shows each group's favicon, and the browser loads that small image from the site's own address (without a referrer) when you open the popup. Choose one of the built-in icons for a group and nothing is loaded for it.

Permissions: `storage` keeps the groups; `activeTab` lets the popup read the address, title and favicon address of the tab you are on when you click the icon or use the shortcut.

## Files

| File | Job |
| --- | --- |
| `manifest.json` | Permissions (`storage`, `activeTab`) and the shortcut |
| `groups.js` | What is stored, and the checks every stored value goes through |
| `popup.html`, `popup.js` | The group list and the new-group box |
| `popup.css`, `theme.js` | Shared look, light/dark toggle |

## License

Copyright (c) 2026 zkrogfoss. [MIT](LICENSE), without any warranty.
