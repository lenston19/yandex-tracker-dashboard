import { array, boolean, mixed, number, object, string, type InferType } from 'yup'
import type { HeatmapWeeks } from '../types'
import type { SiteSettingsStore } from '../store/use-site-settings-store'
import { DEFAULT_ISSUE_STATUSES } from '../../../core/constants/issues'
import { getAssigneeStatuses } from '../../../core/utils/my-issues'

const statuses = () => array().of(string().trim().min(1).required())
const roleStatuses = () => statuses().nullable()
const settingsSchema = object({
  organizationId: string().trim().min(1),
  hoursInDay: number()
    .min(0)
    .test('finite', 'Некорректное число', value => value === undefined || Number.isFinite(value)),
  gold: number()
    .min(0)
    .test('finite', 'Некорректное число', value => value === undefined || Number.isFinite(value)),
  isShowWeeklyLoading: boolean(),
  timeZone: object({ id: string().required(), label: string().required() }).noUnknown().optional(),
  heatmap: object({ show: boolean(), weeks: mixed<HeatmapWeeks>().oneOf([13, 27, 40, 53]) })
    .noUnknown()
    .optional(),
  accuracyWidget: object({ show: boolean() }).noUnknown().optional(),
  myIssues: object({
    show: boolean(),
    statuses: statuses(),
    statusesByRole: object({ assignee: roleStatuses(), reviewer: roleStatuses(), qaEngineer: roleStatuses() })
      .noUnknown()
      .optional(),
    roles: object({ assignee: boolean(), reviewer: boolean(), qaEngineer: boolean() }).noUnknown().optional(),
    display: object({
      priority: boolean(),
      status: boolean(),
      assignee: boolean(),
      reviewer: boolean(),
      qaEngineer: boolean(),
      estimation: boolean(),
      deadline: boolean()
    })
      .noUnknown()
      .optional()
  })
    .noUnknown()
    .optional(),
  seasonalThemeActive: boolean(),
  themeEntities: object({ cursor: boolean(), background: boolean(), particles: boolean(), celebrations: boolean() })
    .noUnknown()
    .optional(),
  colorMode: mixed<'light' | 'dark' | 'system'>().oneOf(['light', 'dark', 'system'])
})
  .noUnknown()
  .required()

const backupSchema = object({ version: number().oneOf([1]).required(), settings: settingsSchema })
  .noUnknown()
  .required()

export type SettingsBackup = InferType<typeof backupSchema>

export const serializeSettingsBackup = (settings: unknown): string => {
  const safeSettings = settingsSchema.cast(settings, { stripUnknown: true })
  return JSON.stringify({ version: 1, settings: safeSettings }, null, 2)
}

export const parseSettingsBackup = (raw: string): SettingsBackup => {
  const backup = backupSchema.validateSync(JSON.parse(raw), { strict: true })
  if (backup.settings.timeZone) {
    new Intl.DateTimeFormat('ru', { timeZone: backup.settings.timeZone.id })
  }
  return backup
}

export const canImportOrganization = (store: SiteSettingsStore, backup: SettingsBackup): boolean =>
  !store.accessToken || !backup.settings.organizationId || backup.settings.organizationId === store.organizationId

export const applySettingsBackup = (store: SiteSettingsStore, backup: SettingsBackup) => {
  // A plain copy ensures Pinia merges nested objects instead of replacing reactive state.
  const parsed = parseSettingsBackup(JSON.stringify(backup))
  if (!canImportOrganization(store, parsed))
    throw new Error('В файле другая организация. Выйдите из аккаунта перед импортом.')
  const { organizationId, colorMode, timeZone, ...settings } = parsed.settings
  const myIssues = settings.myIssues
  if (myIssues) {
    const assignee = myIssues.statusesByRole?.assignee
    if (assignee !== undefined) {
      myIssues.statuses = assignee ?? myIssues.statuses ?? [...DEFAULT_ISSUE_STATUSES]
    } else if (myIssues.statuses !== undefined) {
      const legacyStatuses = getAssigneeStatuses(myIssues.statuses)
      myIssues.statuses = legacyStatuses
      myIssues.statusesByRole = { ...myIssues.statusesByRole, assignee: legacyStatuses }
    }
  }
  store.$patch(settings)
  if (timeZone) store.setTimeZone(timeZone)
  if (organizationId) store.organizationId = organizationId
  return colorMode
}
