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
npm test          # unit tests (storage, chapter list, position saving)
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
| `src/components/Home.tsx` | Your library: Add book, Continue reading, Remove. |
| `src/components/Reader.tsx` | The reading screen. Starts the book engine and wires the buttons to it. |
| `src/components/ReaderDock.tsx` | The floating pill and slide-up menu at the bottom of the reader. |
| `src/components/ChapterSheet.tsx` | Chapter list (a bottom drawer) with a "go to chapter number" box. |
| `src/components/Logo.tsx` | The Thoth ibis logo, coloured for the current theme. |
| `src/lib/epub.ts` | Reads a book's title and author, and spots DRM-locked files. |
| `src/lib/readerTheme.ts` | Colours and margins injected into the book's pages. |
| `src/lib/storage.ts` | Saves books and reading positions in IndexedDB. |
| `src/lib/toc.ts` | Turns the book's table of contents into a numbered chapter list. |
| `src/lib/positionSaver.ts` | Saves your spot at most once a second. |
| `src/lib/bookId.ts` | Gives each file a stable ID from its contents. |

## Books and git

`.gitignore` keeps `*.epub`, `books/` and `test-books/` out of git. Keep test books there and
never commit an EPUB you don't have the right to share.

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
