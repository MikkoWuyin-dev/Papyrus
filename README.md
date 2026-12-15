# Papyrus

A personal EPUB reader for the phone. Looks like Apple Books, reads like Novel Phoenix.
Your books stay on your device: nothing is uploaded anywhere.

## Run it on your laptop

```bash
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173) and tap **Add Book**.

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
| `src/components/Home.tsx` | Your books, Add Book, Continue reading, Remove. |
| `src/components/Reader.tsx` | The reading screen. Starts the book engine and wires the buttons to it. |
| `src/components/ChapterSheet.tsx` | Chapter list with a "go to chapter number" box. |
| `src/lib/epub.ts` | Reads a book's title and author, and spots DRM-locked files. |
| `src/lib/readerTheme.ts` | Colours and margins injected into the book's pages. |
| `src/lib/storage.ts` | Saves books and reading positions in IndexedDB. |
| `src/lib/toc.ts` | Turns the book's table of contents into a numbered chapter list. |
| `src/lib/positionSaver.ts` | Saves your spot at most once a second. |
| `src/lib/bookId.ts` | Gives each file a stable ID from its contents. |

## Books and git

`.gitignore` keeps `*.epub`, `books/` and `test-books/` out of git. Keep test books there and
never commit an EPUB you don't have the right to share.
