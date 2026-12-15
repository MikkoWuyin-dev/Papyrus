/**
 * When should the book be laid out again after the screen changes size?
 *
 * The engine's answer is "whenever anything changes": it wipes the chapter
 * off the screen and draws it again. That's what made the text vanish and
 * the end-of-chapter card jump to the top when the connection flickered:
 * on Android a network change can briefly show or hide a bar (Chrome's
 * "No internet" / "Back online" strip, for example), which makes the screen
 * a few pixels taller or shorter.
 *
 * In our one-chapter scrolling view only the width matters: it decides
 * where the lines wrap. A change in height just shows a little more or less
 * of the same page, and the scroll box follows it by itself (it's sized
 * with CSS). So we only re-lay out when the width really changes, e.g. you
 * turn the phone sideways.
 *
 * A width of 0 means the page is hidden for a moment; laying out a chapter
 * into nothing would lose your place, so that's ignored too.
 */
export function widthChanged(before: number, after: number): boolean {
  return after > 0 && Math.round(after) !== Math.round(before)
}
