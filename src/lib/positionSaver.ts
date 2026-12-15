/**
 * Saves the reading position at most once per `intervalMs`.
 *
 * Analogy: a notetaker who writes down where you are in the book,
 * but only glances up once a second instead of on every scroll pixel.
 * If you keep scrolling, they just remember the newest spot and write
 * that one down when the second is up. `flush()` means "write it down now"
 * (we call it when the tab is closing or the book is closed).
 */
export interface PositionSaver<T> {
  /** Tell the saver about a new position. Cheap to call often. */
  update(value: T): void
  /** Save any pending position right away. */
  flush(): Promise<void>
  /** Drop any pending position without saving (used after unmount). */
  cancel(): void
}

export function createPositionSaver<T>(
  save: (value: T) => Promise<void> | void,
  options: { intervalMs?: number; isSame?: (a: T, b: T) => boolean } = {},
): PositionSaver<T> {
  const intervalMs = options.intervalMs ?? 1000
  const isSame = options.isSame ?? ((a: T, b: T) => a === b)

  let pending: { value: T } | null = null
  let lastSaved: { value: T } | null = null
  let timer: ReturnType<typeof setTimeout> | null = null

  async function writePending() {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (!pending) return
    const { value } = pending
    pending = null
    if (lastSaved && isSame(lastSaved.value, value)) return
    lastSaved = { value }
    await save(value)
  }

  return {
    update(value) {
      pending = { value }
      if (!timer) {
        timer = setTimeout(() => {
          timer = null
          void writePending()
        }, intervalMs)
      }
    },
    flush: writePending,
    cancel() {
      if (timer) clearTimeout(timer)
      timer = null
      pending = null
    },
  }
}
