import { describe, expect, it } from 'vitest'
import { widthChanged } from './resize'

describe('widthChanged', () => {
  it('ignores a change in height alone (same width)', () => {
    expect(widthChanged(412, 412)).toBe(false)
  })

  it('ignores tiny sub-pixel wobble', () => {
    expect(widthChanged(412, 412.3)).toBe(false)
  })

  it('re-lays out when the width really changes (phone turned sideways)', () => {
    expect(widthChanged(412, 915)).toBe(true)
    expect(widthChanged(915, 412)).toBe(true)
  })

  it('ignores a hidden page (width 0)', () => {
    expect(widthChanged(412, 0)).toBe(false)
  })
})
