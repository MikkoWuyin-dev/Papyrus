# Papyrus

**A calm place to read your EPUBs, online or off.**

Papyrus is a calm, phone-first EPUB reader. Add a DRM-free book, read it one chapter at a
time, and pick up where you left off. Your books stay on your device: nothing is uploaded
anywhere. The reading feel is modelled on Novel Phoenix; the look is lapis and gold, with
Thoth's ibis as the logo.

**Live:** https://papyrus-reader.vercel.app

![Papyrus link preview: the ibis logo and "A calm place to read your EPUBs"](public/og-image.jpg)

<table>
  <tr>
    <td><img src="docs/screenshots/library/list-dark.png" width="200" alt="Library, list view, dark theme"></td>
    <td><img src="docs/screenshots/reading-page/after-top-light.png" width="200" alt="Reading page, light theme"></td>
    <td><img src="docs/screenshots/reader-menu/after-dark.png" width="200" alt="Reader menu, dark theme"></td>
    <td><img src="docs/screenshots/reading-settings/after-light.png" width="200" alt="Reading settings, light theme"></td>
  </tr>
</table>

## What it does

**Library**
- Add a book with **Add book** (any DRM-free `.epub`). Adding the same file twice keeps one copy.
- The book you're reading now sits on top with a big **Continue reading** button.
- Your other books show as a list (cover, chapter, percent read) or a grid of covers. The
  list/grid choice is remembered on this device.
- Real covers from the book, or a coloured stand-in when a book has none.
- Remove a book with the bin icon (it asks first).
- DRM-locked files are spotted and explained instead of failing silently.
- Light and dark theme switch, remembered between visits.

**Reading**
- One chapter at a time, scrolling down through it. Under the last line sit a **Next
  chapter** card and a Previous button.
- Your spot is saved as you read, so every book opens where you left it.
- Progress in the top bar: percent read, chapter number (for example 19/81) and a thin
  progress line. Each can be switched on or off.
- Back to top button once you've scrolled down a chapter.
- Auto next chapter (off by default): reach the end and the next chapter opens after a
  3-second countdown you can cancel.
- Auto scroll: the page moves by itself at speed 1 to 10, pauses when you touch it, with
  play/pause, slower, faster and off controls.
- Bookmarks: save any spot, see each one's chapter, first words and percent, jump to it or
  delete it.
- Contents list with a "go to chapter number" box.
- Long-press to select and copy text, even in books that try to block it.

**The menu**
A small pill floats at the bottom centre. Its left half opens Contents; its right half opens
a rounded panel with Contents, Bookmark this spot, Bookmarks, Auto scroll, Reading settings,
Light/Dark theme and Your library. Tapping the page never pops the menu up by surprise.

**Reading settings** (all saved, with **Reset to default**)
- Text size 14 to 40, line spacing, paragraph spacing.
- Font: the book's own, Literata, Figtree, Playfair or Hyperlegible (Atkinson Hyperlegible).
- Alignment (book's own, left, justified) and first-line indent (book's own, none, indent).
- Page colours: Papyrus, Mist, White, Sepia, Stone in light; Ink, Night, Black, Charcoal,
  Navy, Dusk in dark.
- Accent colour: Lapis (default), Gold, Teal, Green, Purple, Rose, Orange.

**Install and offline**
- Installs like an app (Android Chrome: the download icon on the library screen; iPhone:
  Safari > Share > Add to Home Screen).
- After the first visit the whole app works with no connection, and so does every book
  you've added.
- A new version downloads quietly and waits for you to tap **Update**, so the page never
  reloads while you read.

**Feel**
- A loading screen where the ibis flies in and lands on its perch (the full flight once per
  visit, a quick landing after that).
- Opening a book, its cover grows into the page; going back, the page shrinks into the cover.
- Menus use a frosted "liquid glass" look; text on it is tested to stay readable.
- Everything respects "reduce motion" on your phone.

**Not built yet:** read aloud, highlights, dictionary, page-turn mode, bold word starts,
seamless scrolling between chapters.

## Built with

- [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org), bundled by
  [Vite](https://vite.dev)
- [HeroUI v3](https://heroui.com) components and [Tailwind CSS 4](https://tailwindcss.com)
- [epub.ts](https://github.com/likecoin/epub.ts) (`@likecoin/epub-ts`), the engine that opens
  and shows the book
- [idb](https://github.com/jakearchibald/idb) for IndexedDB, the browser's database on your
  device
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app) for install and offline
- [Vitest](https://vitest.dev) for tests, [oxlint](https://oxc.rs) for style checks
- Fonts bundled in `public/fonts` (all SIL Open Font License): Figtree (interface),
  Playfair Display (headings), Literata and Atkinson Hyperlegible (reading)

## Run it on your laptop

```bash
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173) and tap **Add book**.

To try it on your phone over the same Wi‑Fi, run `npm run dev -- --host` and open the
"Network" address it prints on your phone.

## Other commands

```bash
npm test          # unit tests (every src/lib/*.test.ts file)
npm run lint      # code style checks
npm run typecheck # TypeScript checks
npm run build     # production build into dist/
npm run preview   # serve the build, offline support included
```

## Where things live

**Screens and pieces** (`src/components/`)

| File | What it does |
| --- | --- |
| `src/main.tsx`, `src/App.tsx` | Start the app and pick the screen: library or reader. |
| `src/route.ts` | Tiny "router": `#/` is the library, `#/read/<id>` is a book. |
| `src/theme.ts` | Light/dark theme, remembered between visits. |
| `src/index.css` | Tailwind + HeroUI styles, brand colours, glass, and motion. |
| `Home.tsx` | The library: Reading now card, list or grid, Add book, Remove. |
| `BookCover.tsx` | A book's real cover, or a coloured stand-in when it has none. |
| `Reader.tsx` | The reading screen. Starts the book engine and wires everything to it. |
| `ReaderDock.tsx` | The floating pill and the slide-up menu at the bottom of the reader. |
| `ReaderSettings.tsx` | Reading settings inside that menu. |
| `ChapterSheet.tsx` | The contents list (a bottom sheet) with a "go to chapter number" box. |
| `BookmarkSheet.tsx` | Your bookmarks for the open book: jump to one or delete it. |
| `AutoScrollBar.tsx` | Auto scroll controls (play/pause, slower, faster, off) above the pill. |
| `AppUpdates.tsx` | The "works offline now" and "new version ready" notes on the library screen. |
| `Logo.tsx` | The Thoth ibis logo, coloured for the current theme. |
| `LogoLoader.tsx` | The perched ibis shown while a book opens. |
| `ScreenNotice.tsx` | The whole-screen note when a book is missing or can't be opened. |
| `icons.tsx` | Small line icons used around the app. |

**How it works** (`src/lib/`)

| File | What it does |
| --- | --- |
| `epub.ts` | Reads a book's title, author and cover, and spots DRM-locked files. |
| `storage.ts` | Saves books, covers, page maps, reading positions and bookmarks in IndexedDB. |
| `bookId.ts` | Gives each file a stable ID from its contents, so a book is never added twice. |
| `settings.ts` | Reading settings: the choices, the defaults, and saving them. |
| `readerTheme.ts` | Turns your reading settings into the CSS put into the book's pages. |
| `progress.ts` | Works out how far through the book you are. |
| `positionSaver.ts` | Saves your spot at most once a second. |
| `toc.ts` | Turns the book's table of contents into a numbered chapter list. |
| `bookmarks.ts` | The words shown for each bookmark, and sorting them into reading order. |
| `autoNext.ts` | Auto next chapter: the 3-second countdown at the end of a chapter. |
| `autoScroll.ts` | Auto scroll: moves the page at a steady speed, pausing when you touch it. |
| `libraryView.ts` | Remembers list or grid for the library. |
| `coverUrls.ts` | Keeps each cover picture ready while the app is open. |
| `fonts.ts` | The bundled fonts and their `@font-face` rules. |
| `fontCache.ts`, `appFonts.ts` | Keep font files in memory, so a dropped connection never swaps in a plain font. |
| `resize.ts` | Only redraws the chapter when the screen width changes (stops network blips blanking it). |
| `splash.ts` | Takes the loading screen away once the first screen is ready. |
| `viewTransition.ts`, `morph.ts` | The smooth screen changes and the cover-to-page morph. |
| `install.ts` | The Install button: keeps Chrome's install offer until you tap it. |
| `contrast.ts` | Measures colour contrast, so tests can check every colour stays readable. |

Each file starts with a comment that explains what it does in plain words. Tests sit next to
the file they test (`*.test.ts`).

## Install and offline, in detail

Papyrus is a Progressive Web App (set up in `vite.config.ts` with `vite-plugin-pwa`).

- After the first visit, a service worker keeps a copy of the whole app (code, styles, fonts,
  icons). Books already live in IndexedDB on the device. So the app and every book you've
  added open with no connection.
- Still needs the network: the very first visit, and fetching a new version.
- Icons are `public/pwa-*.png`, `maskable-512x512.png` and `apple-touch-icon-180x180.png`,
  made from `logo-dark.svg` on an ink-black tile (`#121213`).
- The service worker only runs in a build (`npm run build && npm run preview`), not in
  `npm run dev`.

## Link preview

When the link is shared, apps read the tags in the `<head>` of `index.html`:

- **Title:** Papyrus
- **Description:** A calm place to read your EPUBs, online or off.
- **Picture:** `public/og-image.jpg` (1200 × 630), served at
  https://papyrus-reader.vercel.app/og-image.jpg. It's a `.jpg` so the offline copy, which
  keeps only `.png` and `.svg` pictures, doesn't carry it.

Apps keep their own copy of a preview for days. After changing any of this, ask them to fetch
it again:

- Facebook and WhatsApp: [Sharing Debugger](https://developers.facebook.com/tools/debug/),
  paste the link, then **Scrape Again**.
- LinkedIn: [Post Inspector](https://www.linkedin.com/post-inspector/).
- Anything else: [opengraph.xyz](https://www.opengraph.xyz) shows what most apps will see.
- A quick trick for a fresh preview in a chat: add `?v=2` to the end of the link.

## Design

- **Logo:** our own drawing of the hieroglyph Gardiner G26, Thoth's sacred ibis on a standard
  (`public/logo-light.svg`, `public/logo-dark.svg`, `public/favicon.svg`;
  [preview](docs/logo-preview.png)).
- **Colours:** lapis blue (`#2F5BBF` light, `#8EABFF` dark) and gold (`#9A6F12` light,
  `#E0B04A` dark) on warm greys, with a near-black "Ink" dark theme (`#09090A`).
- **Type:** Figtree for the interface, Playfair Display for headings.
- **Motion:** plain CSS only, and only `transform` and `opacity`, so a busy phone stays smooth.
- Before and after screenshots of each screen are in [`docs/screenshots`](docs/screenshots).

## Deploying

Vercel builds and publishes `main` automatically to https://papyrus-reader.vercel.app.
Changes go in on a branch and a pull request; merging the pull request publishes them.

## Books and git

`.gitignore` keeps `*.epub`, `books/` and `test-books/` out of git. Keep test books there and
never commit an EPUB you don't have the right to share.
