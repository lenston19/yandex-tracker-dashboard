import { describe, it, expect, vi, beforeEach } from 'vitest'
import yandexTrackerApi from '~/core/api/yandex-tracker.api'
import { useMyIssuesWidgetStore } from '../../app/modules/dashboard/store/use-my-issues-widget-store'
import { useAuthStore } from '../../app/core/store/use-auth-store'
import { useIssueBus } from '../../app/core/composables/use-issue-bus'
import { useSiteSettingsStore } from '../../app/modules/settings/store/use-site-settings-store'
import { nextTick } from 'vue'

vi.mock('~/core/api/yandex-tracker.api', () => ({
  default: {
    issueSearchRaw: vi.fn(),
    worklogListByIssue: vi.fn().mockResolvedValue([])
  }
}))

const makeIssue = (key: string) =>
  ({
    key,
    assignee: { id: '42' },
    reviewer: { id: '42' },
    status: { key: 'open', display: 'Открыт' }
  }) as any

const rawResponse = (issues: any[]) => ({
  headers: new Headers({ 'X-Total-Count': String(issues.length), 'X-Total-Pages': '1' }),
  _data: issues
})

describe('use-my-issues-widget-store: гонка рефетча и смены статуса', () => {
  beforeEach(() => {
    vi.mocked(yandexTrackerApi.issueSearchRaw).mockReset()
    useAuthStore().mySelf = { login: 'tester', display: 'Tester', trackerUid: 42 } as any
    const settings = useSiteSettingsStore()
    settings.myIssues.roles = { assignee: true, reviewer: false, qaEngineer: false }
  })

  it('не возвращает задачу, если устаревший рефетч резолвится после удаления по issue-bus', async () => {
    const store = useMyIssuesWidgetStore()

    vi.mocked(yandexTrackerApi.issueSearchRaw).mockResolvedValueOnce(rawResponse([makeIssue('BO-1')]) as any)
    await store.refresh()
    expect(store.issues.map(i => i.key)).toEqual(['BO-1'])

    useIssueBus().emit({ key: 'BO-1', status: { key: 'closed', display: 'Закрыта' } as any })
    expect(store.issues).toHaveLength(0)

    vi.mocked(yandexTrackerApi.issueSearchRaw).mockResolvedValueOnce(rawResponse([makeIssue('BO-1')]) as any)
    await store.refresh()

    expect(store.issues).toHaveLength(0)
  })

  it('сбрасывает страницу и запрашивает выбранную роль на сервере', async () => {
    const settings = useSiteSettingsStore()
    const store = useMyIssuesWidgetStore()
    vi.mocked(yandexTrackerApi.issueSearchRaw).mockResolvedValue(rawResponse([makeIssue('BO-2')]) as any)
    settings.myIssues.roles.reviewer = true
    await nextTick()
    await store.refresh()
    store.page = 2
    store.roleFilter = 'reviewer'
    await nextTick()
    await store.refresh()
    expect(store.page).toBe(1)
    expect(yandexTrackerApi.issueSearchRaw).toHaveBeenLastCalledWith(
      { query: expect.stringMatching(/^Reviewer: tester AND Status: review/) },
      5,
      '1'
    )
  })

  it('показывает задачу в роли ревьюера после перехода из роли исполнителя', async () => {
    const store = useMyIssuesWidgetStore()
    useSiteSettingsStore().myIssues.roles.reviewer = true
    store.roleFilter = 'assignee'
    vi.mocked(yandexTrackerApi.issueSearchRaw).mockResolvedValue(rawResponse([makeIssue('BO-3')]) as any)
    await nextTick()
    await store.refresh()
    const status = { key: 'review', display: 'На ревью' } as any
    useIssueBus().emit({ key: 'BO-3', status })
    expect(store.issues).toHaveLength(0)
    store.roleFilter = 'reviewer'
    await nextTick()
    await store.refresh()
    expect(store.issues[0]?.status.key).toBe('review')
    store.roleFilter = 'all'
    await nextTick()
    await store.refresh()
    expect(store.issues[0]?.key).toBe('BO-3')
  })

  it('очищает предыдущую выдачу при ошибке загрузки новой роли', async () => {
    const store = useMyIssuesWidgetStore()
    useSiteSettingsStore().myIssues.roles.reviewer = true
    store.roleFilter = 'assignee'
    vi.mocked(yandexTrackerApi.issueSearchRaw).mockResolvedValue(rawResponse([makeIssue('BO-4')]) as any)
    await nextTick()
    await store.refresh()
    expect(store.issues).toHaveLength(1)
    vi.mocked(yandexTrackerApi.issueSearchRaw).mockRejectedValue(new Error('network'))
    store.roleFilter = 'reviewer'
    await nextTick()
    await store.refresh()
    expect(store.issues).toHaveLength(0)
  })
})
