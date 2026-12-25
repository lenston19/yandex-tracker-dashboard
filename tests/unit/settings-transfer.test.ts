import { describe, expect, it } from 'vitest'
import { parseSettingsBackup, serializeSettingsBackup } from '../../app/modules/settings/utils/settings-transfer'

describe('settings backup', () => {
  it('exports only portable values and round-trips role statuses', () => {
    const raw = serializeSettingsBackup({
      organizationId: 'org',
      accessToken: 'secret',
      hoursInDay: 8,
      timeZone: { id: 'Europe/Moscow', label: 'Moscow' },
      myIssues: {
        statusesByRole: { assignee: ['open'], reviewer: null, qaEngineer: ['readyQa'] },
        roles: { reviewer: true }
      },
      colorMode: 'dark'
    })
    expect(raw).not.toContain('secret')
    expect(parseSettingsBackup(raw).settings.myIssues?.statusesByRole?.qaEngineer).toEqual(['readyQa'])
  })
  it('accepts a partial versioned configuration', () => {
    expect(
      parseSettingsBackup(
        JSON.stringify({ version: 1, settings: { hoursInDay: 7, myIssues: { roles: { reviewer: true } } } })
      )
    ).toEqual({ version: 1, settings: { hoursInDay: 7, myIssues: { roles: { reviewer: true } } } })
  })

  it.each([
    '{',
    JSON.stringify({ version: 2, settings: {} }),
    JSON.stringify({ version: 1, settings: { hoursInDay: '8' } }),
    JSON.stringify({ version: 1, settings: { accessToken: 'secret' } }),
    JSON.stringify({ version: 1, settings: { myIssues: { roles: { reviewer: 'true' } } } })
  ])('rejects invalid or unsupported backups', raw => {
    expect(() => parseSettingsBackup(raw)).toThrow()
  })
})
