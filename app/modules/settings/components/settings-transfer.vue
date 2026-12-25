<script setup lang="ts">
import UiCard from '~/core/components/ui/ui-card.vue'
import { useSettingsTransfer } from '../composables/use-settings-transfer'

const { exportUrl, openFileDialog, pending, isLoading, errorMessage, cancelImport, applySettings } =
  useSettingsTransfer()
</script>

<template>
  <ui-card
    title="Перенос настроек"
    :ui="{ body: 'sm:p-0 p-0' }"
  >
    <div class="divide-y divide-default">
      <div class="flex flex-wrap items-center justify-between gap-3 px-2 py-1.5 lg:px-4 lg:py-3">
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium">Экспорт настроек</p>
          <p class="text-xs text-muted">
            Сохраните настройки для другого устройства. Токен авторизации в файл не входит.
          </p>
        </div>
        <u-button
          :to="exportUrl"
          external
          download="tracker-dashboard-settings.json"
          icon="i-lucide-download"
          label="Скачать JSON"
          size="sm"
          variant="outline"
          class="shrink-0"
        />
      </div>

      <div class="space-y-3 px-2 py-1.5 lg:px-4 lg:py-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0 flex-1">
            <p class="text-sm font-medium">Импорт настроек</p>
            <p class="text-xs text-muted">Восстановите конфигурацию из ранее сохранённого файла JSON.</p>
          </div>
          <u-button
            icon="i-lucide-upload"
            label="Выбрать файл"
            size="sm"
            variant="outline"
            :loading="isLoading"
            class="shrink-0"
            @click="openFileDialog()"
          />
        </div>

        <u-alert
          v-if="errorMessage"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          title="Не удалось импортировать настройки"
          :description="errorMessage"
        />

        <u-alert
          v-if="pending"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          title="Применить настройки из файла?"
          :ui="{
            title: 'text-base font-semibold leading-6',
            description: 'mt-3 space-y-3 opacity-100',
            actions: 'mt-4 w-full'
          }"
        >
          <template #description>
            <div
              class="inline-flex max-w-full items-center gap-2 rounded-md border border-default bg-default px-2.5 py-1.5 text-xs text-default"
            >
              <u-icon
                name="i-lucide-file-json"
                class="size-4 shrink-0 text-muted"
              />
              <span class="min-w-0 font-mono break-all">{{ pending.fileName }}</span>
            </div>
            <p class="text-xs/relaxed text-muted">Значения параметров из файла заменят текущие настройки.</p>
          </template>
          <template #actions>
            <div class="ml-auto flex flex-wrap justify-end gap-2">
              <u-button
                label="Отмена"
                variant="ghost"
                color="neutral"
                size="sm"
                @click="cancelImport"
              />
              <u-button
                label="Применить"
                color="success"
                size="sm"
                @click="applySettings"
              />
            </div>
          </template>
        </u-alert>
      </div>
    </div>
  </ui-card>
</template>
