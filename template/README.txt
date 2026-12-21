===================================================================================================
 STEAM STORE KIT - INSTRUCTIONS FOR THE AI
===================================================================================================

FOR THE HUMAN
  Open your game in Unity with the Unity MCP connected, then tell your AI:
      "Do the task in this folder."  (give it the path of this folder)

FOR THE AI
  This file is your complete brief. Read it to the end before doing anything.
  Goal: produce EVERYTHING the game's Steam store page needs, at the highest quality, and as MUCH
  showcase material as makes the game look its best - then report what is still missing.
  The Steamworks Auto Completer browser extension later uploads this folder to Steamworks.
  You never touch Steamworks yourself.


---------------------------------------------------------------------------------------------------
 0. READ FIRST
---------------------------------------------------------------------------------------------------
  1. MY_GUIDELINES.txt  - the developer's own rules (art style, tone, things to show or avoid).
                          They override everything in this file, except Steam's rules (section 9).
  2. Steamworks_Template.xlsx - the game data you fill in (section 3).
  3. The game itself, through Unity MCP: scenes, prefabs, menus, existing art, logos, credits,
     README/design docs in the Unity project. Learn the game before you capture it.


---------------------------------------------------------------------------------------------------
 1. THIS FOLDER IS MODULAR - ADD AS MUCH AS YOU WANT
---------------------------------------------------------------------------------------------------
  Nothing here is a fixed quantity. The placeholders only show the naming and the minimum.
  - Screenshots: Screenshot_01 ... Screenshot_05 are placeholders. Add Screenshot_06, _07, ... _30.
    There is no upper limit. The number is the order on the store page.
  - Videos: as many as you want in 05_Trailers/ (Trailer_01_..., Trailer_02_..., ...), each one a
    row in the "Trailers" sheet with its own name and category.
  - GIFs: as many as you want in 06_GIFs/ (Gif_01_..., Gif_02_...), each used by an "About" row.
  - Languages: one column per language in "Store Text" and "About"; add or delete columns freely.
  - About This Game: as many rows (sections, texts, bullets, GIFs) as the game deserves.
  - Achievements: one icon pair per achievement, any count.
  A file whose name ends with _TODO is a white placeholder: it is NEVER uploaded. When the real file
  exists, delete its placeholder. Optional placeholders you will not use can be deleted too.


---------------------------------------------------------------------------------------------------
 2. FOLDER MAP AND NAMING (exact - the extension relies on these names)
---------------------------------------------------------------------------------------------------
  01_Capsules/     HeaderCapsule_920x430.png      SmallCapsule_462x174.png
                   MainCapsule_1232x706.png       VerticalCapsule_748x896.png
                   PageBackground_1438x810.png    (optional)
  02_Library/      LibraryCapsule_600x900.png     LibraryHeader_920x430.png
                   LibraryHero_3840x1240.png      LibraryLogo_1280x720.png
  03_Icons/        ShortcutIcon_256x256.png       AppIcon_184x184.jpg
  04_Screenshots/  Screenshot_01_<W>x<H>.png  ...  (store order = number order, 01 first)
  05_Trailers/     Trailer_01_<ShortName>.mp4 ...  (e.g. Trailer_01_Gameplay.mp4)
  06_GIFs/         Gif_01_<Topic>.gif ...          (e.g. Gif_03_BossFight.gif)
  07_Achievements/ <API_NAME>_ACHIEVED.png  and  <API_NAME>_UNACHIEVED.png
  10_Build/        content/ = the game build. Do not touch .env, PUSH_BUILD.bat, push_build.ps1.
  Rules: no spaces, PascalCase topic names, lowercase extensions, two-digit counters, the real size
  in the screenshot file name. Localised image: add the Steam language code before the extension,
  e.g. Screenshot_03_1920x1080_japanese.png.


---------------------------------------------------------------------------------------------------
 3. THE EXCEL (Steamworks_Template.xlsx) - FILL EVERY SHEET
---------------------------------------------------------------------------------------------------
  Project      GameName (exact store title), Developer, Publisher, Website, SupportEmail,
               SupportURL, Discord, Twitter, YouTube, Platforms, DepotID if known.
               ProjectFolderPath = the absolute Windows path of THIS folder (needed for build push).
               NEVER edit AppID: the extension writes it from the open Steamworks page.
  Store Text   Row ShortDescription, one column per language (header = Steam code).
  About        Order | Type | Media | AltText | <language columns...>
               Type = heading / text / bullets / gif / image.
               text, heading, bullets: write the text in every language column (bullets: one per line).
               gif, image: put the file in Media (e.g. 06_GIFs/Gif_02_Combat.gif) + AltText;
               leave the language columns empty - the same file is used for every language.
  Languages    One row per language THE GAME supports: Interface / FullAudio / Subtitles = x.
               Only use codes from the "Steam Languages" sheet (dropdown).
  SystemReq    Minimum / Recommended for Windows. Read the real numbers from the project (target
               platform, render pipeline, texture sizes) and the build size. Be honest, not low.
  Trailers     One row per video: File | Name (shown on Steam) | Category | BeforeScreenshots | AllAges
               Category = Gameplay / General / Teaser / Interview.
               BeforeScreenshots = x for the 1-2 best videos (Steam shows the first two before the
               screenshots). AllAges = x unless the video has mature content.
  Steam Languages  Reference only: all 103 Steam codes. Store text can be translated into 30 of them.

  LANGUAGES - be maximalist here too: translate ShortDescription and every About text into EVERY
  language listed in the Languages sheet that has "Store page text = yes" in Steam Languages.
  Translate naturally (native marketing tone), keep game terms consistent with the game's own
  localisation files if they exist in the Unity project.


---------------------------------------------------------------------------------------------------
 4. ASSET SPECIFICATIONS (from partner.steamgames.com/doc - follow exactly)
---------------------------------------------------------------------------------------------------
  Asset                 Size (px)              Format     Notes
  --------------------  ---------------------  ---------  ------------------------------------------
  Header Capsule        920 x 430              PNG/JPG    title + art only
  Small Capsule         462 x 174              PNG/JPG    logo must stay readable at 120 x 45
  Main Capsule          1232 x 706             PNG/JPG    title + art only
  Vertical Capsule      748 x 896              PNG/JPG    title + art only
  Page Background       1438 x 810             PNG/JPG    optional, dark, subtle, no text
  Library Capsule       600 x 900              PNG/JPG    key art + logo, no other text
  Library Header        920 x 430              PNG/JPG    title + art only
  Library Hero          3840 x 1240            PNG        ART ONLY: no logo, no text.
                                                          Keep key content in the central 860 x 380
  Library Logo          1280 wide and/or       PNG        transparent background, logotype only
                        720 tall
  Shortcut Icon         256 x 256 (or 512)     PNG/ICO
  App Icon              184 x 184              JPG
  Screenshots           >= 1920 x 1080, 16:9   PNG/JPG    minimum 5 (aim far higher, see section 5)
  Trailers              1920 x 1080            MP4        H.264 + AAC, 30 or 60 fps, >= 5000 kbps,
                                                          audio 44.1 or 48 kHz, 16:9
  Trailer thumbnail     1920 x 1080            JPG/PNG    optional custom frame, no text
  About GIFs            width <= 4096          GIF        <= 12 s each, < 5 MB each, and ALL About
                                                          images + GIFs together < 15 MB
  Achievement icons     256 x 256 (min 64)     PNG        colour ACHIEVED + grey UNACHIEVED
  Event cover / header  800 x 450 / 1920 x 622 PNG/JPG    optional, only for events
  Always deliver the highest quality Steam accepts: screenshots at the highest clean resolution the
  game renders (3840 x 2160 if it looks sharp, else 2560 x 1440, never below 1920 x 1080), videos at
  1920 x 1080 60 fps with a high bitrate (10-20 Mbps is a good target), lossless PNG for art.


---------------------------------------------------------------------------------------------------
 5. BE MAXIMALIST - SHOWCASE THE GAME AS MUCH AS POSSIBLE
---------------------------------------------------------------------------------------------------
  The minimums are not the goal. The best store pages show a LOT. Targets:
  Screenshots   20 or more (at least 12). Cover every mechanic, mode, level/biome, enemy type, boss,
                upgrade/progression screen, character, co-op/multiplayer, late-game spectacle, and
                quiet "beauty" shots. Order: the first 4-5 must instantly explain the game and look
                the most impressive (they appear first and in previews). At least 4 all-ages.
  Videos        3 or more:
                  Trailer_01_Gameplay      60-90 s, pure gameplay, Category Gameplay, before shots
                  Trailer_02_Announcement  30-45 s, punchy hook, Category Teaser, before shots
                  Trailer_03_Features      60-120 s, walk through each feature, Category General
                Add more when there is material: per-mode videos, boss/level showcases, a launch or
                update trailer, a dev diary (Category Interview), a 15-30 s short.
  GIFs          8 or more short loops for About This Game: one hook GIF at the top plus one per
                feature section. Stay inside the 15 MB total budget (aim ~1-1.5 MB each).
  About         A hook, then 5-8 feature sections (heading + GIF + 2 short sentences or bullets),
                then modes/content list, then a short closing line. Skimmable, no wall of text.
  Languages     Every supported store language translated (section 3).
  Achievements  If the game has achievements, an icon pair for every one.
  More good material is always better than less - as long as every single item is high quality and
  shows the real game. Never pad with filler, duplicates or near-identical shots.


---------------------------------------------------------------------------------------------------
 6. UNITY CAPTURE TOOL (through Unity MCP)
---------------------------------------------------------------------------------------------------
  First look for an existing capture tool in the project (search for SteamCapture, ScreenCapture,
  RecorderController, "screenshot" scripts). Reuse it if it exists. If not, create one:
  Location   Assets/Editor/SteamCapture/ (editor window "Tools > Steam Capture") plus, if play-mode
             hotkeys are needed, a runtime component wrapped in #if UNITY_EDITOR || DEVELOPMENT_BUILD
             so it never ships in a release build.
  Input      NEW Input System ONLY (UnityEngine.InputSystem, Keyboard.current[Key.F9]...).
             Never use UnityEngine.Input / the legacy Input Manager.
  Features   - Screenshot at a chosen resolution with supersampling (render a camera into a
               RenderTexture at 2x, downscale), optional "hide UI" (disable UI canvases/layers),
               save PNG straight into 04_Screenshots/ with the next free number.
             - Presets for every size in section 4 (capsules, library art, icons) for key-art renders.
             - Video: Unity Recorder (package com.unity.recorder; if missing, add it and tell the
               user) - MovieRecorderSettings, MP4 H.264, 1920 x 1080, 60 fps, quality High.
             - Burst / sequence capture for picking the best frame.
             - Optional free camera / photo mode and time-scale slow-motion for cinematic shots.
  Rules      Never hand-edit .meta files (Unity generates them). Do not change gameplay code; keep the
             tool self-contained. Verify it compiles (Unity console clean) before using it.

  GIF from a recorded clip (ffmpeg; check `ffmpeg -version` first, ask the user before installing):
    ffmpeg -ss <start> -t <seconds> -i clip.mp4 -vf "fps=25,scale=800:-1:flags=lanczos,palettegen=stats_mode=diff" pal.png
    ffmpeg -ss <start> -t <seconds> -i clip.mp4 -i pal.png -lavfi "fps=25,scale=800:-1:flags=lanczos [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" Gif_01_Topic.gif
    Too big? lower fps (20), width (640), or length - never drop below readable quality.
  Final trailer encode:
    ffmpeg -i edit.mov -c:v libx264 -profile:v high -preset slow -crf 16 -pix_fmt yuv420p -r 60 -c:a aac -b:a 320k -ar 48000 -movflags +faststart Trailer_01_Gameplay.mp4


---------------------------------------------------------------------------------------------------
 7. HOW THE BEST STORE PAGES DO IT
---------------------------------------------------------------------------------------------------
  CAPSULES  The single most important art. Huge, readable logo; one strong focal point (hero
            character / iconic moment); high contrast; genre obvious at a glance; consistent style
            across all capsules. Test it downscaled to 120 x 45 and 184 x 69: if the title is not
            readable, make it bigger. Render key art from the game (posed scene, best lighting,
            supersampled), then composite the logo. Text = the game title only.
  LIBRARY   Hero: wide cinematic environment, no text, important content inside the safe area.
            Logo: clean transparent PNG of the title, works on dark and light art.
  SCREENSHOTS  Real gameplay in action, never menus first. Each shot shows something different.
            Rule of thirds, the player character visible, the HUD reduced or hidden when it clutters
            (keep it in 1-2 shots so players see real gameplay), peak moments (combos, explosions,
            big enemies), varied palettes. No marketing text, no logos on screenshots.
  GIFs      One idea per GIF, 3-6 s, seamless loop (end where it starts), start on the action,
            readable at small width, no tiny text.
  TRAILERS  Gameplay within the first 3-5 seconds, no long logo intros. Hook -> core loop ->
            variety -> best moments -> title card with the game name and "Wishlist on Steam" /
            release window at the end. Cut on the beat, 1-3 s per shot, show progression and scale.
            Music and sound matter: use the game's own soundtrack and SFX. Captions for key lines.
  SHORT DESCRIPTION  One or two sentences: genre + the unique hook + what the player does + the
            fantasy/feeling. Concrete, no hype words, no "now available", no prices. ~300 chars max.
  ABOUT     First line = the hook. Then features as headings with a GIF each and 1-2 punchy
            sentences or bullets. Talk about what the player DOES and FEELS. Mention modes, content
            amount, replayability, co-op, controller support, accessibility.
  ALT TEXT  Describe what the GIF/image shows in one plain sentence (for screen readers).


---------------------------------------------------------------------------------------------------
 8. LOCALISED ART (optional)
---------------------------------------------------------------------------------------------------
  Art with text (only the logo/title is allowed anyway) can be localised: same name + language code
  (e.g. HeaderCapsule_920x430_japanese.png). Prefer textless art so one version serves every
  language. Works for capsules, library art and screenshots; the base version (no language code)
  must always exist. Screenshots showing UI text can be localised the same way:
  Screenshot_03_1920x1080_japanese.png is shown instead of Screenshot_03 to Japanese users (same
  scene, game running in that language). Only use codes of the "Steam Languages" sheet with
  "Store page text = yes", and only languages listed in the Languages sheet.


---------------------------------------------------------------------------------------------------
 9. STEAM'S RULES (non-negotiable)
---------------------------------------------------------------------------------------------------
  - Capsules (Header, Small, Main, Vertical) and Library Capsule/Header: game art + the game title
    only. NO review scores, awards, quotes, "Wishlist now", discounts, release dates, URLs, QR codes,
    other products, or any other text. Real case: the Knockfall Demo review FAILED because the
    Header, Main and Vertical capsules and the Library Capsule and Header had extra text/logos.
  - Library Hero: no text, no logo. Library Logo: only the logotype on transparency.
  - Screenshots: real gameplay only - no concept art, pre-rendered stills, awards or marketing copy.
  - Everything PG-13; trading cards, emoticons and achievement icons all-ages.
  - About section: no links to other sites, no fake Steam UI (buttons, prices), no ads for other games.


---------------------------------------------------------------------------------------------------
 10. BEFORE YOU FINISH - CHECK EVERYTHING
---------------------------------------------------------------------------------------------------
  - Read the real pixel size of every image with a tool (never guess) and the format of every file.
  - Every required asset exists with the exact name; its _TODO placeholder is deleted.
  - Screenshot numbering has no gaps; the best ones come first.
  - Every video has a row in "Trailers"; every GIF is used by an "About" row; GIF budget < 15 MB.
  - Every language column is complete; ShortDescription <= 300 characters in each language.
  - View every capsule at small size and check the rules in section 9.


---------------------------------------------------------------------------------------------------
 11. WRITE _AI_REPORT.txt (in this folder, overwrite it each time)
---------------------------------------------------------------------------------------------------
  STEAM ASSET REPORT - <GameName> - <date>
  SUMMARY: <n>/<N> required assets OK - <s> screenshots - <v> videos - <g> GIFs - <l> languages
  == MISSING (required) ==            - <asset> <size> -> <folder/file name>
  == WRONG SIZE / FORMAT ==           - <file> is <WxH> (<fmt>), needs <WxH> (<fmt>)
  == MADE BY ME ==                    - <file>  (<what it shows>)
  == EXCEL ==                         - <sheet>: what you filled / what is still empty
  == RULE WARNINGS ==                 - <file>: <rule>
  == IDEAS TO SHOWCASE EVEN MORE ==   - extra screenshots/videos/GIFs worth making
  == NEXT STEPS FOR THE HUMAN ==      1. ...
  Then tell the user in chat the 5 most important points.


---------------------------------------------------------------------------------------------------
 12. HARD RULES
---------------------------------------------------------------------------------------------------
  - Never upload anything, never open or click anything on Steamworks, never run PUSH_BUILD.bat,
    push_build.ps1 or steamcmd, never read, print or edit 10_Build/.env (it holds credentials).
  - Never delete the user's files - only _TODO placeholders you have replaced (or unused optional
    placeholders). If two files compete for one name, keep both (_ALT) and say so in the report.
  - Never resize, stretch or upscale a wrong-sized image to "fix" it - recapture or re-render it.
  - Never invent features, numbers, awards or quotes. Everything must show and describe the real game.
  - Unity: New Input System only, never hand-edit .meta files, do not change gameplay code.
