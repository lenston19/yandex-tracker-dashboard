import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import SettingsTransfer from '../../app/modules/settings/components/settings-transfer.vue'
import { useSiteSettingsStore } from '../../app/modules/settings/store/use-site-settings-store'
import { parseSettingsBackup } from '../../app/modules/settings/utils/settings-transfer'

describe('settings transfer card', () => {
  it('updates the downloadable backup when live settings change', async () => {
    const createUrl = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:backup-${createUrl.mock.calls.length}`)
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const store = useSiteSettingsStore()
    const originalHours = store.hoursInDay
    const wrapper = await mountSuspended(SettingsTransfer)
    try {
      const link = wrapper.get('a[download="tracker-dashboard-settings.json"]')
      const previousUrl = link.attributes('href')
      expect(previousUrl).toMatch(/^blob:backup-/)

      store.hoursInDay = originalHours + 1
      await nextTick()

      expect(link.attributes('href')).not.toBe(previousUrl)
      expect(revokeUrl).toHaveBeenCalledWith(previousUrl)
      const blob = createUrl.mock.calls.at(-1)?.[0] as Blob
      expect(parseSettingsBackup(await blob.text()).settings.hoursInDay).toBe(originalHours + 1)
    } finally {
      wrapper.unmount()
      store.hoursInDay = originalHours
      createUrl.mockRestore()
      revokeUrl.mockRestore()
    }
  })
})
