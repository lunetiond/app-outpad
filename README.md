# app-outpad

a note-taking application for windows, where all data is stored locally as plain text files. no account, no server, no internet connection.

---

## purpose

- write and organize notes into pages and folders
- store all notes locally on your computer in markdown format, readable in any text editor
- maintain full privacy without cloud syncing or third-party tracking

---

## features

- block editor with slash menu, floating toolbar, and right-click context menu for text formatting
- complete text formatting: bold, italic, underline, strikethrough, inline code, links, text color, and background color
- sidebar featuring a page and folder tree, favorites, and trash
- right-click actions on files and folders to rename, pin, duplicate, and delete
- drag and drop to move and reorder files and folders
- forward and backward navigation history, plus breadcrumbs
- quick search
- light, dark, or system-synced themes, with indonesian and english language options
- auto-save and full note backup into a single zip file from the settings menu

---

## tech stack

tauri 2 (rust and webview2), react, typescript, vite, tailwind css, and blocknote.

---

## installation

choose the `.exe` (nsis) installer for per-user installation, or `.msi` for all windows user accounts.

the installer is not digitally signed, so windows smartscreen will display a warning. click more info, then select run anyway.

---

## note data structure

all notes are stored in the application data folder:

```text
%appdata%\app-outpad\data
```

- each page is stored as a single `.md` file
- child pages are located inside a folder sharing the same name as their parent page
- images and covers are stored in `.outpad/assets`
- deleted items are moved to `.outpad/trash`
- `.outpad/index.sqlite` is a search cache that can be safely deleted and rebuilt

installing a newer version or uninstalling the application will not delete your data folder.