import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPositionSaver } from './positionSaver'

describe('createPositionSaver', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('saves only the newest value once the interval passes', async () => {
    const save = vi.fn()
    const saver = createPositionSaver<string>(save, { intervalMs: 1000 })

    saver.update('a')
    saver.update('b')
    saver.update('c')
    expect(save).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith('c')
  })

  it('saves at most once per interval while scrolling continues', async () => {
    const save = vi.fn()
    const saver = createPositionSaver<number>(save, { intervalMs: 1000 })

    for (let i = 0; i < 30; i++) {
      saver.update(i)
      await vi.advanceTimersByTimeAsync(100) // 3 seconds of "scrolling"
    }
    expect(save.mock.calls.length).toBeLessThanOrEqual(3)
    await saver.flush()
    expect(save).toHaveBeenLastCalledWith(29)
  })

  it('flush saves straight away and skips duplicates', async () => {
    const save = vi.fn()
    const saver = createPositionSaver<{ cfi: string }>(save, {
      isSame: (a, b) => a.cfi === b.cfi,
    })

    saver.update({ cfi: 'x' })
    await saver.flush()
    expect(save).toHaveBeenCalledTimes(1)

    saver.update({ cfi: 'x' })
    await saver.flush()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('cancel drops the pending value', async () => {
    const save = vi.fn()
    const saver = createPositionSaver<string>(save)
    saver.update('a')
    saver.cancel()
    await vi.advanceTimersByTimeAsync(5000)
    expect(save).not.toHaveBeenCalled()
  })
})
