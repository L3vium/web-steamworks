// Asset specs + folder layout. Must match extension/dev/CONTRACT.md. Sizes: partner.steamgames.com/doc/store/assets.

export const FOLDERS = {
  capsules: '01_Capsules',
  library: '02_Library',
  icons: '03_Icons',
  screenshots: '04_Screenshots',
  trailers: '05_Trailers',
  gifs: '06_GIFs',
  achievements: '07_Achievements',
  build: '10_Build',
};

// upload: how Start sends it to Steamworks. dropzone = Graphical Assets drop zone (placed by dimensions).
export const ASSETS = [
  { key: 'HeaderCapsule', label: 'Header Capsule', folder: FOLDERS.capsules, w: 920, h: 430, ext: 'png', required: true, upload: 'dropzone', slot: 'header_image' },
  { key: 'SmallCapsule', label: 'Small Capsule', folder: FOLDERS.capsules, w: 462, h: 174, ext: 'png', required: true, upload: 'dropzone', slot: 'small_capsule' },
  { key: 'MainCapsule', label: 'Main Capsule', folder: FOLDERS.capsules, w: 1232, h: 706, ext: 'png', required: true, upload: 'dropzone', slot: 'main_capsule' },
  { key: 'VerticalCapsule', label: 'Vertical Capsule', folder: FOLDERS.capsules, w: 748, h: 896, ext: 'png', required: true, upload: 'dropzone', slot: 'hero_capsule' },
  { key: 'PageBackground', label: 'Page Background', folder: FOLDERS.capsules, w: 1438, h: 810, ext: 'png', required: false, upload: 'dropzone' },
  { key: 'LibraryCapsule', label: 'Library Capsule', folder: FOLDERS.library, w: 600, h: 900, ext: 'png', required: true, upload: 'dropzone', slot: 'library_capsule' },
  { key: 'LibraryHeader', label: 'Library Header', folder: FOLDERS.library, w: 920, h: 430, ext: 'png', required: true, upload: 'dropzone', slot: 'library_header' },
  { key: 'LibraryHero', label: 'Library Hero', folder: FOLDERS.library, w: 3840, h: 1240, ext: 'png', required: true, upload: 'dropzone', slot: 'library_hero' },
  { key: 'LibraryLogo', label: 'Library Logo', folder: FOLDERS.library, w: 1280, h: 720, ext: 'png', required: true, upload: 'dropzone', slot: 'library_logo' },
  { key: 'ShortcutIcon', label: 'Shortcut Icon', folder: FOLDERS.icons, w: 256, h: 256, ext: 'png', required: true, upload: 'clienticon' },
  { key: 'AppIcon', label: 'App Icon', folder: FOLDERS.icons, w: 184, h: 184, ext: 'jpg', required: true, upload: 'appicon' },
  { key: 'Screenshot', label: 'Screenshots', folder: FOLDERS.screenshots, w: 1920, h: 1080, ext: 'png', required: true, upload: 'screenshots', min: 5, prefix: 'Screenshot_' },
  { key: 'Trailer', label: 'Trailer', folder: FOLDERS.trailers, w: 1920, h: 1080, ext: 'mp4', required: true, upload: 'trailers', min: 1, prefix: 'Trailer_', video: true },
  { key: 'Gif', label: 'About GIFs', folder: FOLDERS.gifs, w: 1170, h: 658, ext: 'gif', required: false, upload: 'about', min: 0, prefix: 'Gif_' },
];

// Languages whose store page text (short description, About) can be translated - Steam "full support" minus Arabic.
// Verified against the live store editor (app[content][short_description][<key>] fields).
export const STORE_LANGS = ['english', 'french', 'italian', 'german', 'spanish', 'latam', 'bulgarian', 'czech', 'danish', 'dutch', 'finnish', 'greek', 'hungarian', 'indonesian', 'japanese', 'koreana', 'malay', 'norwegian', 'polish', 'brazilian', 'portuguese', 'romanian', 'russian', 'schinese', 'swedish', 'thai', 'tchinese', 'turkish', 'ukrainian', 'vietnamese'];
