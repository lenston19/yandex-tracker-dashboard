<script setup lang="ts">
import { useNow, useClipboard } from '@vueuse/core'
import { useModal } from 'vue-final-modal'
import { useTimerStore } from '~/core/store/use-timer-store'
import { formatHoursToHHMMSS } from '~/core/utils/time'
import { HEROICONS } from '~/core/constants/heroicons'
import { useIssueTransitionModal } from '~/core/composables/use-issue-transition-modal'
import type { Yandex } from '~/core/types/api/yandex-tracker/yandex-tracker.entity'

const timerStore = useTimerStore()
const { isRunning, issueKey, startedAt } = storeToRefs(timerStore)

const now = useNow({ interval: 1000 })

const { copy, copied, isSupported: isClipboardSupported } = useClipboard()
const copyLabel = computed(() => (copied.value ? 'Скопировано' : 'Скопировать номер задачи'))

const displayTime = computed(() => {
  if (!isRunning.value || !startedAt.value) return '00:00:00'
  const elapsed = Math.max(0, Math.floor((now.value.getTime() - new Date(startedAt.value).getTime()) / 1000))
  return formatHoursToHHMMSS(elapsed / 3600)
})

const { startWithConfirm } = useIssueTransitionModal()

const { open: openIssueModal } = useModal({
  component: defineAsyncComponent(() => import('./timer-issue-modal.vue')),
  attrs: {
    onSelect: (issue: Yandex.Issue) => startWithConfirm(issue)
  }
})

const { open: openStopModal, patchOptions: patchStopModal } = useModal({
  component: defineAsyncComponent(() => import('./timer-stop-modal.vue'))
})

const handleStop = () => {
  if (!startedAt.value) return
  const frozen = Math.max(0, Math.floor((now.value.getTime() - new Date(startedAt.value).getTime()) / 1000))
  patchStopModal({ attrs: { frozenSeconds: frozen } })
  openStopModal()
}
</script>

<template>
  <div
    v-if="isRunning"
    class="flex w-full flex-col gap-1.5"
  >
    <u-badge
      variant="subtle"
      color="neutral"
      size="lg"
      class="flex w-full items-center"
    >
      <span class="size-2 shrink-0 animate-pulse rounded-full bg-error" />
      <span class="shrink-0 font-mono text-sm tabular-nums">{{ displayTime }}</span>
      <u-tooltip
        :delay-duration="0"
        :text="issueKey ?? ''"
      >
        <u-link
          :to="`https://tracker.yandex.ru/${issueKey}`"
          target="_blank"
          class="min-w-0 flex-1 truncate text-xs"
        >
          {{ issueKey }}
        </u-link>
      </u-tooltip>
    </u-badge>

    <div class="flex w-full items-center gap-1">
      <u-tooltip
        v-if="isClipboardSupported"
        class="flex-1"
        :delay-duration="0"
        :text="copyLabel"
      >
        <u-button
          variant="outline"
          block
          :aria-label="copyLabel"
          :color="copied ? 'success' : 'primary'"
          :icon="copied ? HEROICONS.CHECK : HEROICONS.CLIPBOARD_DOCUMENT"
          :disabled="copied"
          @click="copy(issueKey ?? '')"
        />
      </u-tooltip>

      <u-tooltip
        class="flex-1"
        text="Остановить таймер"
        :delay-duration="0"
      >
        <u-button
          :icon="HEROICONS.STOP_CIRCLE"
          variant="solid"
          color="error"
          block
          @click="handleStop"
        />
      </u-tooltip>
    </div>
  </div>

  <div
    v-else
    class="flex w-full items-center justify-between gap-1"
  >
    <p class="animate-pulse text-sm italic">Трекер простаивает</p>
    <u-tooltip
      text="Начать отслеживание"
      :delay-duration="0"
    >
      <u-button
        :icon="HEROICONS.PLAY_CIRCLE"
        variant="ghost"
        square
        @click="openIssueModal()"
      />
    </u-tooltip>
  </div>
</template>
