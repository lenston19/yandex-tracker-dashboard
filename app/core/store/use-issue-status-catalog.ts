import yandexTrackerApi from '~/core/api/yandex-tracker.api'
import { useSiteSettingsStore } from '~/modules/settings'
import type { IssueStatusCatalog } from '~/core/utils/my-issues'

export const useIssueStatusCatalog = defineStore('issue-status-catalog', () => {
  const { organizationId, accessToken } = storeToRefs(useSiteSettingsStore())
  const catalog = ref<IssueStatusCatalog>([])
  const loading = ref(false)
  const failed = ref(false)
  let version = 0

  const refresh = async () => {
    const request = ++version
    catalog.value = []
    failed.value = false
    loading.value = false
    if (!organizationId.value || !accessToken.value) return
    loading.value = true
    try {
      const result = await yandexTrackerApi.statusesList()
      if (request === version) catalog.value = result ?? []
    } catch {
      if (request === version) failed.value = true
    } finally {
      if (request === version) loading.value = false
    }
  }

  watch([organizationId, accessToken], refresh, { immediate: true })
  return { catalog, loading, failed, refresh }
})
