# Steamworks Auto Completer

```
Steamworks/
  extension/   the Chrome extension - load this folder in Chrome (dev/ = tools + tests, native/ = build-push helper)
  template/    the project template - copy it once per game (e.g. Gemsek_Steam)
```

## Setup (once)

1. Chrome -> `chrome://extensions` -> enable **Developer mode** -> **Load unpacked** -> pick `extension/`. Pin it.
2. For the build push: double-click `extension/native/install_helper.bat` once (registers the local helper for this user only).
3. After changing extension files: click the reload icon on the extension card in `chrome://extensions`.

## The template is yours

`template/` is the only source: edit it as you like. Put your Steam build account in `template/10_Build/.env` and your own rules for the AI in `template/MY_GUIDELINES.txt` once, and every new project inherits them. The popup's **Template** button downloads this folder as `NewGame_Steam.zip`, exactly as it is, in one click.

`Steamworks/template` is a Windows link (junction) to `extension/template` - Chrome only lets an extension read files inside its own folder. Edit either path, it is the same files. Don't delete `extension/template`.

## Languages

In the Excel, each store language is a column (`english`, `french`, `japanese`...) in **Store Text** and **About**; add or delete columns to choose how many languages the store page has. **Languages** lists the languages the game supports (dropdown of Steam codes), and **Steam Languages** is the reference of all 103 codes (30 can have translated store text). Start fills every language present and removes translations for languages you deleted from the Excel.

Images can be localised too: add the language code before the extension (`HeaderCapsule_920x430_japanese.png`, `Screenshot_03_1920x1080_japanese.png`). Start uploads localised capsules/library art with the others (Steam assigns the language from the name) and attaches each localised screenshot to its base screenshot. The base version without a code is always required.

## Per game

1. Copy `template/` next to your game and rename it, e.g. `Gemsek_Steam` (or use **Template** in the popup).
2. Tell your AI (with Unity MCP open): *"Do the task in the `Gemsek_Steam` folder."* It follows `README.txt`: fills the Excel, builds a capture tool if needed, makes screenshots, GIFs, trailer and capsules, and writes `_AI_REPORT.txt`.
3. Fill `10_Build/.env` (Steam build account) and copy your build into `10_Build/content/` if you want to push it.
4. Open your app on partner.steamgames.com, click the extension icon:
   - **Choose** this game's folder (each App ID remembers its own folder; Chrome re-asks access once per session). Nothing can start without it. The folder check lists what is missing or not compliant; click ⟳ to re-analyse.
   - **Start** fills everything it can for the Steam checklist (basic info, languages, system requirements, descriptions, capsules, library art, screenshots as Gameplay, trailers, icons) from the folder and the Excel, and writes the App ID into the Excel. It works with whatever assets exist. **Stop** halts after the current action.
   - **Push the build too** also uploads `10_Build/content` with steamcmd in a visible window. If Steam e-mails you a Steam Guard code you get a loud alert - type the code in that window.
   - **Delete all…** (type the App ID) resets the store page texts, languages, system requirements, screenshots and trailers.
5. Review the page, then submit for review **yourself**.

## Never done automatically

Publishing, "Mark as ready for review", submitting, releasing, deleting the app or packages, pricing, depots/builds settings. Changes are saved as store-page drafts. Capsules, library art and icons can't be deleted in Steamworks (only replaced). Content Survey, release date, tags and controller wizards stay manual (shown as "manual" in the popup checklist).
