# Papyrus

A personal EPUB reader for the phone, built with [HeroUI](https://heroui.com) in baby blue and radiant gold.
Reads like Novel Phoenix.
Your books stay on your device: nothing is uploaded anywhere.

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
npm test          # unit tests (storage, settings, colours, progress, chapter list, position saving, bookmarks, auto next, auto scroll)
npm run lint      # code style checks
npm run typecheck # TypeScript checks
npm run build     # production build into dist/
```

## Where things live

| File | What it does |
| --- | --- |
| `src/App.tsx` | Picks the screen: home or reader. Loads a book from the device before reading. |
| `src/route.ts` | Tiny "router": `#/` is home, `#/read/<id>` is a book. |
| `src/theme.ts` | Light/dark theme, remembered between visits. |
| `src/index.css` | Tailwind + HeroUI styles, and the brand colours for light and dark. |
| `src/components/Home.tsx` | Your library: covers, chapter and percent read, Add book, Continue reading, Remove. |
| `src/components/BookCover.tsx` | A book's real cover, or a coloured stand-in when it has none. |
| `src/components/Reader.tsx` | The reading screen. Starts the book engine and wires the buttons to it. |
| `src/components/ReaderDock.tsx` | The floating pill and slide-up menu at the bottom of the reader. |
| `src/components/ReaderSettings.tsx` | Reading settings inside that menu: size, font, spacing, alignment, indent, colours, reading helpers, progress. |
| `src/components/ChapterSheet.tsx` | Chapter list (a bottom drawer) with a "go to chapter number" box. |
| `src/components/AutoScrollBar.tsx` | The auto scroll controls (play/pause, slower, faster, off) above the pill. |
| `src/components/BookmarkSheet.tsx` | Your bookmarks for the open book: jump to one or delete it. |
| `src/components/Logo.tsx` | The Thoth ibis logo, coloured for the current theme. |
| `src/lib/epub.ts` | Reads a book's title, author and cover, and spots DRM-locked files. |
| `src/lib/readerTheme.ts` | Turns your reading settings into the CSS injected into the book's pages. |
| `src/lib/settings.ts` | Reading settings: the choices, the defaults, and saving them in localStorage. |
| `src/lib/progress.ts` | Works out how far through the book you are. |
| `src/lib/fonts.ts` | Loads the two bundled reading fonts (files in `public/fonts`). |
| `src/lib/contrast.ts` | Measures colour contrast, so tests can check every colour choice is readable. |
| `src/lib/storage.ts` | Saves books, covers, page maps, reading positions and bookmarks in IndexedDB. |
| `src/lib/toc.ts` | Turns the book's table of contents into a numbered chapter list. |
| `src/lib/positionSaver.ts` | Saves your spot at most once a second. |
| `src/lib/bookmarks.ts` | The words shown for each bookmark, and sorting them into reading order. |
| `src/lib/autoNext.ts` | Auto next chapter: the 3-second countdown at the end of a chapter. |
| `src/lib/autoScroll.ts` | Auto scroll: moves the page at a steady speed, pausing when you touch it. |
| `src/lib/bookId.ts` | Gives each file a stable ID from its contents. |

## Books and git

`.gitignore` keeps `*.epub`, `books/` and `test-books/` out of git. Keep test books there and
never commit an EPUB you don't have the right to share.

## Fonts

Two reading fonts ship with the app, both under the SIL Open Font License (licence files sit next
to the fonts in `public/fonts`):

- **Literata**, designed for long reading on screens.
- **Atkinson Hyperlegible**, from the Braille Institute, made so letters are easy to tell apart.

They only download when you pick them.

## Brand

| Colour | Hex | Used for |
| --- | --- | --- |
| Baby blue | `#89CFF0` | Main brand colour: buttons, highlights, the ibis on dark |
| Navy | `#0A2A43` | Text on baby blue, the ibis on light |
| Blue ink | `#1C6E9E` | Blue text and focus rings on light backgrounds |
| Radiant gold | `#FFC629` | Accents and icons on dark, the standard in the logo |
| Gold (graphics) | `#B58000` | Gold icons and shapes on light backgrounds |
| Gold ink | `#8C6400` | Gold text on light backgrounds |

The logo is our own drawing of the Egyptian hieroglyph Gardiner **G26**, the sacred ibis on a
standard, which stood for Thoth, the god of writing and knowledge.
Files: `public/logo-light.svg`, `public/logo-dark.svg`, `public/favicon.svg` (switches with the
browser's light/dark setting).

![Logo preview](docs/logo-preview.png)
