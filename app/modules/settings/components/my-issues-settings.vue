<script setup lang="ts">
import { useSiteSettingsStore } from '~/modules/settings/store/use-site-settings-store'
import UiCard from '~/core/components/ui/ui-card.vue'
import { HEROICONS } from '~/core/constants/heroicons'
import { ISSUE_STATUS_OPTIONS } from '~/core/constants/issues'
import { getAssigneeStatuses, getDefaultRoleStatuses } from '~/core/utils/my-issues'
import { useIssueStatusCatalog } from '~/core/store/use-issue-status-catalog'

type RoleKey = 'assignee' | 'reviewer' | 'qaEngineer'
type DisplayKey = 'priority' | 'status' | 'assignee' | 'reviewer' | 'qaEngineer' | 'estimation' | 'deadline'

const ROLE_OPTIONS: { key: RoleKey; label: string }[] = [
  { key: 'assignee', label: 'Исполнитель' },
  { key: 'reviewer', label: 'Ревьюер' },
  { key: 'qaEngineer', label: 'QA-инженер' }
]

const DISPLAY_OPTIONS: { key: DisplayKey; label: string }[] = [
  { key: 'priority', label: 'Приоритет' },
  { key: 'status', label: 'Статус' },
  { key: 'assignee', label: 'Исполнитель' },
  { key: 'reviewer', label: 'Ревьюер' },
  { key: 'qaEngineer', label: 'QA-инженер' },
  { key: 'estimation', label: 'Оценка / факт' },
  { key: 'deadline', label: 'Дедлайн' }
]

const { myIssues } = storeToRefs(useSiteSettingsStore())

const { catalog, loading, failed } = storeToRefs(useIssueStatusCatalog())
const statusesFor = (role: RoleKey) =>
  myIssues.value.statusesByRole?.[role] ??
  (role === 'assignee' ? getAssigneeStatuses(myIssues.value.statuses) : getDefaultRoleStatuses(role, catalog.value))
const statusOptions = computed(() => {
  const options = new Map(ISSUE_STATUS_OPTIONS.map(option => [option.value, option.label]))
  catalog.value.forEach(status => options.set(status.key, status.name))
  ROLE_OPTIONS.forEach(role =>
    statusesFor(role.key).forEach(key => {
      if (!options.has(key)) options.set(key, key)
    })
  )
  return [...options].map(([value, label]) => ({ value, label }))
})
const setStatuses = (role: RoleKey, values: string[] | null) => {
  myIssues.value.statusesByRole ??= { assignee: null, reviewer: null, qaEngineer: null }
  myIssues.value.statusesByRole[role] = values
  if (role === 'assignee') myIssues.value.statuses = values ?? getDefaultRoleStatuses(role, catalog.value)
}
const addStatus = (role: RoleKey, value: string) => {
  const key = value.trim()
  if (key && !statusesFor(role).includes(key)) setStatuses(role, [...statusesFor(role), key])
}
</script>

<template>
  <ui-card
    title="Мои задачи"
    :ui="{ body: 'sm:p-0 p-0' }"
  >
    <label class="flex items-center justify-between gap-4 px-2 py-1.5 lg:px-4 lg:py-3">
      <div class="min-w-0">
        <p class="text-sm font-medium">Показывать виджет</p>
        <p
          class="text-xs text-muted"
          aria-hidden="true"
        >
          Список активных задач на дашборде
        </p>
      </div>
      <u-switch
        v-model="myIssues.show"
        class="shrink-0"
        :checked-icon="HEROICONS.CHECK_20_SOLID"
        :unchecked-icon="HEROICONS.X_MARK_20_SOLID"
      />
    </label>
    <u-separator />
    <div class="px-2 py-1.5 lg:px-4 lg:py-3">
      <p class="mb-2 text-sm font-medium">Искать задачи по роли</p>
      <div class="flex flex-col gap-1.5">
        <div
          v-for="item in ROLE_OPTIONS"
          :key="item.key"
          class="space-y-2 py-2"
        >
          <label class="flex items-center justify-between gap-4">
            <span class="text-sm text-muted">{{ item.label }}</span>
            <u-switch
              v-model="myIssues.roles[item.key]"
              size="sm"
            />
          </label>
          <div class="flex items-center gap-2">
            <u-select-menu
              :model-value="statusesFor(item.key)"
              :items="statusOptions"
              value-key="value"
              multiple
              :loading="loading"
              :create-item="failed"
              :aria-label="`Статусы: ${item.label}`"
              class="min-w-0 flex-1"
              placeholder="Выберите статусы"
              @update:model-value="setStatuses(item.key, $event)"
              @create="addStatus(item.key, $event)"
            />
            <u-button
              variant="ghost"
              color="neutral"
              size="xs"
              label="Сбросить"
              @click="setStatuses(item.key, null)"
            />
          </div>
        </div>
        <p
          v-if="failed"
          class="text-xs text-muted"
        >
          Список статусов организации недоступен. Можно добавить статус по его ключу вручную.
        </p>
      </div>
    </div>
    <u-separator />
    <div class="px-2 py-1.5 lg:px-4 lg:py-3">
      <p class="mb-2 text-sm font-medium">Элементы отображения</p>
      <div class="flex flex-col gap-1.5">
        <label
          v-for="item in DISPLAY_OPTIONS"
          :key="item.key"
          class="flex items-center justify-between gap-4"
        >
          <p class="text-sm text-muted">{{ item.label }}</p>
          <u-switch
            v-model="myIssues.display[item.key]"
            size="sm"
            :checked-icon="HEROICONS.CHECK_20_SOLID"
            :unchecked-icon="HEROICONS.X_MARK_20_SOLID"
          />
        </label>
      </div>
    </div>
  </ui-card>
</template>
