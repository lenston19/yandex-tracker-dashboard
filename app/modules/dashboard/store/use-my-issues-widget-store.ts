import yandexTrackerApi from '~/core/api/yandex-tracker.api'
import type { Yandex } from '~/core/types/api/yandex-tracker/yandex-tracker.entity'
import { useAuthStore } from '~/core/store/use-auth-store'
import { useTryCatchWithLoading } from '~/core/composables/use-try-catch-with-loading'
import { useSiteSettingsStore } from '~/modules/settings'
import {
  buildRoleStatusQuery,
  getAssigneeStatuses,
  getDefaultRoleStatuses,
  getIssueUserRoles,
  getIssuesOrderParam,
  getEffectiveIssueRoles,
  ISSUE_ROLE_OPTIONS,
  type IssueRoleFilter,
  type RoleStatuses
} from '~/core/utils/my-issues'
import { useWorklogBus } from '~/core/composables/use-worklog-bus'
import { useIssueBus } from '~/core/composables/use-issue-bus'
import { useIssueSpentHours } from '~/core/composables/use-issue-spent-hours'
import { MY_ISSUES_SORT_MODE, type MyIssuesSortMode } from '../models/constants/my-issues-sort'
import { useIssueStatusCatalog } from '~/core/store/use-issue-status-catalog'

const PAGE_SIZE = 5

export const useMyIssuesWidgetStore = defineStore('my-issues-widget', () => {
  const { login, mySelf } = storeToRefs(useAuthStore())
  const { myIssues } = storeToRefs(useSiteSettingsStore())
  const { catalog } = storeToRefs(useIssueStatusCatalog())

  const issues = ref<Yandex.Issue[]>([])
  const page = ref(1)
  const totalCount = ref(0)
  const totalPages = ref(1)
  const sortMode = ref<MyIssuesSortMode>(MY_ISSUES_SORT_MODE.PRIORITY)
  const roleFilter = ref<IssueRoleFilter>('all')
  const roleOptions = computed(() => ISSUE_ROLE_OPTIONS.filter(option => myIssues.value.roles[option.value]))
  const effectiveRoles = computed(() => getEffectiveIssueRoles(myIssues.value.roles, roleFilter.value))
  const statuses = computed<RoleStatuses>(() => ({
    assignee: getAssigneeStatuses(myIssues.value.statuses, myIssues.value.statusesByRole?.assignee),
    reviewer: myIssues.value.statusesByRole?.reviewer ?? getDefaultRoleStatuses('reviewer', catalog.value),
    qaEngineer: myIssues.value.statusesByRole?.qaEngineer ?? getDefaultRoleStatuses('qaEngineer', catalog.value)
  }))
  const baseQuery = computed(() => buildRoleStatusQuery(login.value, effectiveRoles.value, statuses.value))
  const { issueSpentHoursMap, fetchSpentHours } = useIssueSpentHours(computed(() => myIssues.value.display.estimation))

  const recentStatusChanges = new Map<string, { status: Yandex.BaseWithKey; at: number }>()
  const STATUS_TTL_MS = 10_000

  const matchesRoleStatus = (issue: Yandex.Issue, status: Yandex.BaseWithKey) =>
    getIssueUserRoles(issue, mySelf.value).some(
      role => effectiveRoles.value[role] && statuses.value[role].includes(status.key)
    )

  const clearResults = () => {
    issues.value = []
    totalCount.value = 0
    totalPages.value = 1
    issueSpentHoursMap.value = new Map()
  }

  const { runWithLoading, isLoading } = useTryCatchWithLoading(async () => {
    if (!login.value || !baseQuery.value) {
      clearResults()
      return
    }
    const requestVersion = refreshVersion
    const query = `${baseQuery.value} ${getIssuesOrderParam(sortMode.value)}`
    const response = await yandexTrackerApi.issueSearchRaw({ query }, PAGE_SIZE, String(page.value))
    if (requestVersion !== refreshVersion) return

    const responseTotalCount = response.headers.get('X-Total-Count')
    const responseTotalPages = response.headers.get('X-Total-Pages')
    totalCount.value = responseTotalCount ? +responseTotalCount : 0
    totalPages.value = responseTotalPages ? +responseTotalPages : 1

    if (totalPages.value > 0 && page.value > totalPages.value) {
      page.value = totalPages.value
      return
    }

    const now = Date.now()
    for (const [key, change] of recentStatusChanges) {
      if (now - change.at > STATUS_TTL_MS) recentStatusChanges.delete(key)
    }
    issues.value = (response._data ?? []).flatMap(issue => {
      const change = recentStatusChanges.get(issue.key)
      if (!change) return [issue]
      return matchesRoleStatus(issue, change.status) ? [{ ...issue, status: change.status }] : []
    })
    await fetchSpentHours(issues.value)
  })

  let refreshVersion = 0
  let pendingRefresh: Promise<undefined> | undefined
  const refresh = () => {
    refreshVersion++
    if (!pendingRefresh) {
      pendingRefresh = (async () => {
        let version: number
        do {
          version = refreshVersion
          await runWithLoading()
        } while (version !== refreshVersion)
        return undefined
      })().finally(() => {
        pendingRefresh = undefined
      })
    }
    return pendingRefresh
  }

  watch(
    [login, baseQuery, sortMode, roleFilter, () => myIssues.value.roles],
    async ([newLogin], [oldLogin]) => {
      if (newLogin !== oldLogin) recentStatusChanges.clear()
      clearResults()
      if (roleFilter.value !== 'all' && !myIssues.value.roles[roleFilter.value]) roleFilter.value = 'all'
      if (page.value !== 1) page.value = 1
      else await refresh()
    },
    { deep: true }
  )

  watch(
    page,
    () => {
      clearResults()
      return refresh()
    },
    { immediate: true }
  )

  useWorklogBus('saved', refresh)
  useIssueBus(({ key, status }) => {
    recentStatusChanges.set(key, { status, at: Date.now() })
    const index = issues.value.findIndex(i => i.key === key)
    if (index === -1) return
    const issue = issues.value[index]!
    if (!matchesRoleStatus(issue, status)) {
      issues.value.splice(index, 1)
    } else {
      issues.value[index]!.status = status
    }
  })

  return {
    issues,
    issueSpentHoursMap,
    isLoading,
    refresh,
    page,
    totalCount,
    totalPages,
    sortMode,
    roleFilter,
    roleOptions
  }
})
