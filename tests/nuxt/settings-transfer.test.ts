import { describe, it, expect } from 'vitest'
import { nextTick, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useSiteSettingsStore } from '../../app/modules/settings/store/use-site-settings-store'
import { applySettingsBackup, parseSettingsBackup } from '../../app/modules/settings/utils/settings-transfer'

describe('settings import into Pinia', () => {
  it('merges a reactive partial backup without replacing live settings', async () => {
    const store = useSiteSettingsStore()
    const { myIssues, heatmap, timeZone } = storeToRefs(store)
    const originalIssues = myIssues.value
    const originalHeatmap = heatmap.value
    const originalZone = timeZone.value
    const backup = ref(
      parseSettingsBackup(
        JSON.stringify({
          version: 1,
          settings: {
            myIssues: { roles: { reviewer: true } },
            heatmap: { show: false },
            timeZone: { id: 'UTC', label: 'UTC' }
          }
        })
      )
    )
    applySettingsBackup(store, backup.value)
    await nextTick()
    expect(myIssues.value).toBe(originalIssues)
    expect(myIssues.value.roles.assignee).toBe(true)
    expect(myIssues.value.roles.reviewer).toBe(true)
    expect(heatmap.value).toBe(originalHeatmap)
    expect(heatmap.value.weeks).toBe(53)
    expect(heatmap.value.show).toBe(false)
    expect(timeZone.value).not.toBe(originalZone)
    expect(timeZone.value.id).toBe('UTC')
  })

  it('normalizes legacy assignee statuses and rejects a different signed-in organization', () => {
    const store = useSiteSettingsStore()
    store.myIssues.statusesByRole.assignee = ['inProgress']
    applySettingsBackup(
      store,
      parseSettingsBackup(JSON.stringify({ version: 1, settings: { myIssues: { statuses: ['open'] } } }))
    )
    expect(store.myIssues.statusesByRole.assignee).toEqual(['open'])
    store.organizationId = 'current'
    store.accessToken = 'token'
    try {
      expect(() =>
        applySettingsBackup(
          store,
          parseSettingsBackup(JSON.stringify({ version: 1, settings: { organizationId: 'other', hoursInDay: 1 } }))
        )
      ).toThrow()
      expect(store.organizationId).toBe('current')
      expect(store.hoursInDay).not.toBe(1)
    } finally {
      store.accessToken = ''
      store.organizationId = ''
    }
  })
})
