// Used by vite.config.ts at build time. Why the app's code loads async: src/lib/startup.ts.

/** Adds `async` to the app's entry script tag(s) in the built index.html. Leaves everything else alone. */
export function asyncEntryScript(html: string): string {
  return html.replace(/<script type="module"(?![^>]*\basync\b)([^>]*\bsrc=)/g, '<script type="module" async$1')
}
