import { useAsyncState, useFileDialog, useObjectUrl } from '@vueuse/core'
import { useSiteSettingsStore } from '../store/use-site-settings-store'
import {
  applySettingsBackup,
  canImportOrganization,
  parseSettingsBackup,
  serializeSettingsBackup,
  type SettingsBackup
} from '../utils/settings-transfer'

interface PendingImport {
  fileName: string
  backup: SettingsBackup
}

export function useSettingsTransfer() {
  const store = useSiteSettingsStore()
  const colorMode = useColorMode()
  const toast = useToast()

  const exportUrl = useObjectUrl(() => {
    const {
      organizationId,
      hoursInDay,
      gold,
      isShowWeeklyLoading,
      timeZone,
      heatmap,
      myIssues,
      accuracyWidget,
      seasonalThemeActive,
      themeEntities
    } = store
    const settings = {
      organizationId: organizationId || undefined,
      hoursInDay,
      gold,
      isShowWeeklyLoading,
      timeZone,
      heatmap,
      myIssues,
      accuracyWidget,
      seasonalThemeActive,
      themeEntities,
      colorMode: colorMode.preference
    }
    return new Blob([serializeSettingsBackup(settings)], { type: 'application/json' })
  })

  const { open: openFileDialog, onChange } = useFileDialog({
    accept: '.json,application/json',
    multiple: false,
    reset: true
  })

  const {
    state: pending,
    isLoading,
    error,
    executeImmediate: readFile
  } = useAsyncState(
    async (file: File): Promise<PendingImport | undefined> => {
      let backup: SettingsBackup
      try {
        backup = parseSettingsBackup(await file.text())
      } catch {
        throw new Error('Проверьте формат и версию файла настроек.')
      }
      if (!canImportOrganization(store, backup)) {
        throw new Error('В файле другая организация. Выйдите из аккаунта перед импортом.')
      }
      return { fileName: file.name, backup }
    },
    undefined,
    { immediate: false, onError: () => {} }
  )

  onChange(files => {
    const file = files?.[0]
    if (file) void readFile(file)
  })

  const errorMessage = computed(() => {
    if (!error.value) return ''
    return error.value instanceof Error ? error.value.message : 'Не удалось применить настройки.'
  })

  const cancelImport = () => {
    pending.value = undefined
    error.value = undefined
  }

  const applySettings = () => {
    if (!pending.value) return
    try {
      const preference = applySettingsBackup(store, pending.value.backup)
      if (preference) colorMode.preference = preference
      cancelImport()
      toast.add({ title: 'Настройки импортированы', color: 'success' })
    } catch (e) {
      error.value = e
    }
  }

  return { exportUrl, openFileDialog, pending, isLoading, errorMessage, cancelImport, applySettings }
}
