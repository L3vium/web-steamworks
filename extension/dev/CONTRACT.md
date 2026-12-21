# Steamworks Auto Completer - shared contract

Repo layout: only `extension/` (load it unpacked in Chrome; `dev/` = tools/tests, `native/` = push helper) and `template/` (the one template, files directly inside).
No file or folder inside `extension/` may start with `_` (Chrome refuses to load it).

- `template/` is the single source of truth (physically `extension/template`; `Steamworks/template` is a junction to it so Chrome can read it). The popup's "Template" button zips it in one click (runtime.getPackageDirectoryEntry + chrome.downloads) exactly as it is (the user may edit it, e.g. put credentials in `10_Build/.env` once so every new project inherits them). Nothing about the template is hard-coded in the extension.
- Each Steam App ID has its own project folder (stored per app in the extension). Folder access is re-granted once per browser session.

Every part (extension, AI brief, push helper) builds against this file. Change it first if something must change.

## Project folder (= `template/`; the user copies it per game, e.g. `Gemsek_Steam/`)

```
README.txt                    AI brief (the AI reads it when told "do the task in this folder")
MY_GUIDELINES.txt             the user's own rules for the AI - read first, they override README.txt (except Steam rules)
Steamworks_Template.xlsx      game data (sheets below)
_AI_REPORT.txt                written by the AI: what is still missing
01_Capsules/   HeaderCapsule_920x430.png  SmallCapsule_462x174.png  MainCapsule_1232x706.png
               VerticalCapsule_748x896.png  PageBackground_1438x810.png (optional)
02_Library/    LibraryCapsule_600x900.png  LibraryHeader_920x430.png  LibraryHero_3840x1240.png
               LibraryLogo_1280x720.png (transparent PNG; 1280 wide and/or 720 tall)
03_Icons/      ShortcutIcon_256x256.png  AppIcon_184x184.jpg
04_Screenshots/ Screenshot_01_<W>x<H>.png|jpg ... (min 5, no maximum, 16:9, >= 1920x1080, order = store order)
05_Trailers/   Trailer_01_<ShortName>.mp4 ... (first = gameplay)
06_GIFs/       Gif_01_<Topic>.gif ...   (used by the About sheet)
07_Achievements/ <API_NAME>_ACHIEVED.png / <API_NAME>_UNACHIEVED.png (256x256)
10_Build/      content/ (the game build; exe at top level)
               .env  PUSH_BUILD.bat  push_build.ps1
               build_config.json   (written by the extension on Start)
               .steamkit           (written by the extension: random token, one line)
               output/push_status.json (written by push_build.ps1)
```

- A file whose name ends in `_TODO` (before the extension) is a white placeholder and is NEVER uploaded.
- Matching is by prefix: `HeaderCapsule*`, `Screenshot_*`, `Trailer_*`, `Gif_*`.
- Localised images: the base name + `_<store language code>` before the extension (`HeaderCapsule_920x430_japanese.png`, `Screenshot_03_1920x1080_koreana.png`; codes from `STORE_LANGS`, `_english` = base). The base (no suffix) version is the one that counts as present. Capsules/library art go through the main drop zone (Steam assigns the language from the suffix). A localised screenshot is attached to its base (same name without the suffix, else same `Screenshot_NN` number) through that screenshot's own localisation drop zone; the card is found by image fingerprint. Videos and GIFs are not localised.

## Steamworks_Template.xlsx

Header row 1 in every sheet. Cells hold plain text.

| Sheet | Columns | Rows / meaning |
|---|---|---|
| `Project` | Field, Value, Notes | GameName, AppID (written by the extension from the open Steamworks page), DepotID, ProjectFolderPath (absolute Windows path of this folder, the AI fills it), Developer, Publisher, Website, SupportEmail, SupportURL, Discord, Twitter, YouTube, Platforms (`Windows, macOS, Linux`) |
| `Store Text` | Field, english, french, ... | One column per store language (header = Steam code). Row ShortDescription (plain text, <= 300 chars). Add a column to add a language, delete it to drop one. |
| `About` | Order, Type, Media, AltText, english, french, ... | Type = `heading` / `text` / `bullets` (one bullet per line) / `gif` / `image`. Text rows: translation per language column. gif/image rows: `Media` = `06_GIFs/Gif_01_x.gif` (shared by all languages). Rendered top to bottom into "About This Game" per language. |
| `Languages` | Language, Interface, FullAudio, Subtitles | Languages the GAME supports (store checkboxes). Language = Steam code (dropdown from `Steam Languages`). `x` = yes. |
| `Steam Languages` | Code, Language, Native name, Store page text | Reference: all 103 Steam codes. Store text can be translated into 30 of them ("yes"); the others (and arabic) are supported-language checkboxes only. |
| `SystemReq` | Field, Minimum, Recommended | OS, Processor, MemoryGB, Graphics, DirectX, StorageGB, Sound, Notes (Windows) |
| `Trailers` | File, Name, Category, BeforeScreenshots, AllAges | One row per video, any number. Category = `Gameplay` / `General` / `Teaser` / `Interview`; `x` = show before screenshots / suitable for all ages. Video files without a row are still uploaded (name from the file name, Gameplay). |

## build_config.json (extension -> push script)

```json
{ "appId": "3905800", "depotId": "3905801", "gameName": "Gemsek", "description": "Build 2026-10-23 14:02" }
```

## 10_Build/.env (user fills; extension never reads it)

```
STEAM_USERNAME=
STEAM_PASSWORD=
STEAMCMD_PATH=C:\Users\bapti\Downloads\steamworks_sdk_165\sdk\tools\ContentBuilder\builder\steamcmd.exe
SET_LIVE_BRANCH=
```

## output/push_status.json (push script -> native host)

`{ "status": "started|guard_code|uploading|done|failed", "message": "...", "time": "ISO" }` - rewritten on every change.

## Native messaging (extension <-> helper)

- Host name `com.steamkit.push`. Extension ID (pinned by manifest "key"): `llhckjbdfgfnpjploahmklhdjkciiegi`.
- Files live in `extension/native/`. Registered at `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.steamkit.push` by double-clicking `extension/native/install_helper.bat` once (writes the host manifest with absolute paths).
- Extension -> host: `{ "cmd": "ping" }` -> `{ "ok": true, "version": "1" }`.
- Extension -> host: `{ "cmd": "push", "folderPath": "D:\\...\\Gemsek_Steam", "token": "<hex>" }`.
  Host checks `<folderPath>\10_Build\.steamkit` == token and `PUSH_BUILD.bat` exists, opens PUSH_BUILD.bat in a NEW visible console window, then relays every change of `output/push_status.json` as `{ "status": ..., "message": ... }` until done/failed, then exits. Errors: `{ "status": "error", "message": ... }`.

## Safety (all parts)

Never: delete the app or packages, touch pricing/packages/depots/builds pages, click Publish (`/apps/publishing/`, `tab_publish`), "Mark as ready for review", Submit, Release, Retire. Store page changes are saved as drafts only.
