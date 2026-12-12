import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useTimerStore } from '../../app/core/store/use-timer-store'

describe('useTimerStore автоотмена по возрасту', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('сбрасывает таймер локально, если он работает дольше суток', () => {
    const store = useTimerStore()
    store.start('BO-1', 'Тестовая задача')
    expect(store.isRunning).toBe(true)

    vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 60_000)

    expect(store.isRunning).toBe(false)
    expect(store.issueKey).toBeNull()
    expect(store.startedAt).toBeNull()
  })

  it('не трогает таймер младше суток', () => {
    const store = useTimerStore()
    store.start('BO-2', 'Тестовая задача')

    vi.advanceTimersByTime(60 * 60 * 1000)

    expect(store.isRunning).toBe(true)
    expect(store.issueKey).toBe('BO-2')
  })
})
