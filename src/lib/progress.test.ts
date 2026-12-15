import { describe, expect, it } from 'vitest'
import { clamp01, estimateProgress, formatPercent, scrollFraction } from './progress'

describe('estimateProgress', () => {
  it('counts whole chapters plus how far into this one you are', () => {
    expect(estimateProgress(0, 10, 0)).toBe(0)
    expect(estimateProgress(4, 10, 0.5)).toBeCloseTo(0.45)
    expect(estimateProgress(9, 10, 1)).toBe(1)
  })

  it('copes with odd input', () => {
    expect(estimateProgress(0, 0, 0.5)).toBe(0)
    expect(estimateProgress(12, 10, 2)).toBe(1)
    expect(estimateProgress(-1, 10, -1)).toBe(0)
  })
})

describe('scrollFraction', () => {
  it('is 0 at the top and 1 at the bottom', () => {
    expect(scrollFraction(0, 2000, 800)).toBe(0)
    expect(scrollFraction(600, 2000, 800)).toBeCloseTo(0.5)
    expect(scrollFraction(1200, 2000, 800)).toBe(1)
  })

  it('is 1 when the chapter fits on one screen', () => {
    expect(scrollFraction(0, 500, 800)).toBe(1)
  })
})

describe('formatPercent', () => {
  it('rounds down, so 99.6% never shows as 100%', () => {
    expect(formatPercent(0)).toBe('0%')
    expect(formatPercent(0.342)).toBe('34%')
    expect(formatPercent(0.996)).toBe('99%')
    expect(formatPercent(1)).toBe('100%')
  })
})

describe('clamp01', () => {
  it('keeps numbers between 0 and 1', () => {
    expect(clamp01(-3)).toBe(0)
    expect(clamp01(0.4)).toBe(0.4)
    expect(clamp01(7)).toBe(1)
    expect(clamp01(Number.NaN)).toBe(0)
  })
})
