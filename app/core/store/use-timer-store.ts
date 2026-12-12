import type { PiniaPluginContext } from 'pinia'
import { useIntervalFn } from '@vueuse/core'
import yandexTrackerApi from '../api/yandex-tracker.api'
import { calculateElapsedSeconds, buildWorklogPayload } from '../utils/time'
import { useTryCatchWithLoading } from '../composables/use-try-catch-with-loading'
import { useWorklogBus } from '../composables/use-worklog-bus'

const MAX_TIMER_AGE_MS = 24 * 60 * 60 * 1000

export const useTimerStore = defineStore(
  'timer',
  () => {
    const isRunning = ref(false)
    const issueKey = ref<string | null>(null)
    const issueSummary = ref<string | null>(null)
    const startedAt = ref<string | null>(null)

    const start = (key: string, summary: string) => {
      issueKey.value = key
      issueSummary.value = summary
      startedAt.value = new Date().toISOString()
      isRunning.value = true
    }

    const { runWithLoading: stop, isLoading: isSaving } = useTryCatchWithLoading(
      async (comment?: string, customSeconds?: number) => {
        if (!issueKey.value || !startedAt.value) throw new Error('Timer is not running')

        const seconds = customSeconds ?? calculateElapsedSeconds(startedAt.value)
        const payload = buildWorklogPayload(startedAt.value, seconds, comment)

        const response = await yandexTrackerApi.worklogCreate(issueKey.value, payload)
        useWorklogBus().emit('saved', response)
        reset()
      }
    )

    const reset = () => {
      isRunning.value = false
      issueKey.value = null
      issueSummary.value = null
      startedAt.value = null
    }

    useIntervalFn(() => {
      if (!isRunning.value || !startedAt.value) return
      const age = Date.now() - new Date(startedAt.value).getTime()
      if (age > MAX_TIMER_AGE_MS) reset()
    }, 60_000)

    return {
      isRunning,
      issueKey,
      issueSummary,
      startedAt,
      isSaving,
      start,
      stop,
      reset
    }
  },
  {
    persist: {
      afterHydrate: (ctx: PiniaPluginContext) => {
        if (ctx.store.startedAt) {
          const age = Date.now() - new Date(ctx.store.startedAt).getTime()
          if (age > MAX_TIMER_AGE_MS) ctx.store.reset()
        }
      }
    }
  }
)
