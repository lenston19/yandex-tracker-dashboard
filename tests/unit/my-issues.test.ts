import { describe, it, expect } from 'vitest'
import {
  buildFetchQuery,
  getIssueUserRoles,
  hideDisplayedUserRoles,
  getEffectiveIssueRoles,
  getAssigneeStatuses,
  buildRoleStatusQuery,
  getDefaultRoleStatuses,
  filterQueueItemsWithIssues,
  groupIssuesByQueue,
  getIssuesOrderParam
} from '../../app/core/utils/my-issues'
import { MY_ISSUES_SORT_MODE } from '../../app/modules/dashboard/models/constants/my-issues-sort'
import type { Yandex } from '../../app/core/types/api/yandex-tracker/yandex-tracker.entity'

const makeIssue = (key: string, queueKey: string, queueDisplay: string): Yandex.Issue => ({
  self: '',
  id: key,
  key,
  version: 1,
  summary: `Summary ${key}`,
  status: { self: '', id: '1', key: 'open', display: 'Открыто' },
  priority: { self: '', id: '1', key: 'normal', display: 'Средний' },
  type: { self: '', id: '1', key: 'task', display: 'Задача' },
  queue: { self: '', id: '1', key: queueKey, display: queueDisplay },
  createdBy: { self: '', id: '1', display: 'User' },
  updatedBy: { self: '', id: '1', display: 'User' },
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z'
})

describe('widget roles', () => {
  it('combines each role with its own statuses', () => {
    expect(
      buildRoleStatusQuery(
        'u',
        { assignee: true, reviewer: true, qaEngineer: true },
        {
          assignee: ['open'],
          reviewer: ['review'],
          qaEngineer: ['testing', 'readyQa']
        }
      )
    ).toBe(
      '((Assignee: u AND Status: open) OR (Reviewer: u AND Status: review) OR ("QA-Engineer": u AND Status: testing, readyQa))'
    )
  })

  it('resolves QA defaults from actual organization status keys', () => {
    expect(
      getDefaultRoleStatuses('qaEngineer', [
        { key: 'testing', name: 'Тестирование' },
        { key: 'readyQa', name: 'Можно тестировать' }
      ])
    ).toEqual(['testing', 'readyQa'])
  })
  it('selects one enabled role and falls back to all enabled roles', () => {
    const roles = { assignee: true, reviewer: true, qaEngineer: false }
    expect(getEffectiveIssueRoles(roles, 'reviewer')).toEqual({ assignee: false, reviewer: true, qaEngineer: false })
    expect(getEffectiveIssueRoles(roles, 'qaEngineer')).toEqual(roles)
    expect(getEffectiveIssueRoles(roles, 'all')).toEqual(roles)
    expect(getEffectiveIssueRoles({ assignee: false, reviewer: false, qaEngineer: false }, 'all')).toEqual({
      assignee: true,
      reviewer: false,
      qaEngineer: false
    })
  })

  it('preserves the legacy empty status fallback but respects a deliberately empty role filter', () => {
    expect(getAssigneeStatuses([], null)).toEqual(['open', 'rediscovered'])
    expect(getAssigneeStatuses(['inProgress'], [])).toEqual([])
  })

  it('identifies all roles using user identity rather than display name', () => {
    const user = { id: '42', self: '', display: 'User' }
    const issue = { ...makeIssue('A-1', 'A', 'A'), assignee: user, reviewer: user, qaEngineer: { ...user, id: '43' } }
    expect(getIssueUserRoles(issue, { trackerUid: 42, self: '' })).toEqual(['assignee', 'reviewer'])
  })

  it('hides the current user from participant details and preserves other display options', () => {
    const display = { assignee: true, reviewer: true, qaEngineer: false, status: true }
    expect(hideDisplayedUserRoles(display, ['assignee'])).toEqual({ ...display, assignee: false })
    expect(hideDisplayedUserRoles(display, ['assignee', 'reviewer'])).toEqual({
      ...display,
      assignee: false,
      reviewer: false
    })
    expect(display.assignee).toBe(true)
  })
})

describe('buildFetchQuery', () => {
  it('базовый запрос с логином и статусами', () => {
    expect(buildFetchQuery('user1', { statuses: ['open', 'rediscovered'], priority: null, queue: '' })).toBe(
      'Assignee: user1 Status: open, rediscovered'
    )
  })

  it('без статусов — не добавляет Status в запрос', () => {
    expect(buildFetchQuery('user1', { statuses: [], priority: null, queue: '' })).toBe('Assignee: user1')
  })

  it('с приоритетом', () => {
    expect(buildFetchQuery('u', { statuses: ['open'], priority: 'critical', queue: '' })).toBe(
      'Assignee: u Status: open Priority: critical'
    )
  })

  it('с очередью', () => {
    expect(buildFetchQuery('u', { statuses: [], priority: null, queue: 'MYQUEUE' })).toBe('Assignee: u Queue: MYQUEUE')
  })

  it('все фильтры одновременно', () => {
    expect(buildFetchQuery('user', { statuses: ['open', 'rediscovered'], priority: 'high', queue: 'PROJ' })).toBe(
      'Assignee: user Status: open, rediscovered Priority: high Queue: PROJ'
    )
  })

  it('добавляет поиск по summary и экранирует кавычки и обратные слеши', () => {
    expect(
      buildFetchQuery('user', { statuses: ['open'], priority: null, queue: 'PROJ', search: 'bug "hot" \\ now' })
    ).toBe('Assignee: user Status: open Queue: PROJ Summary: "bug \\"hot\\" \\\\ now"')
  })

  it('один статус', () => {
    expect(buildFetchQuery('u', { statuses: ['open'], priority: '', queue: '' })).toBe('Assignee: u Status: open')
  })
})

describe('buildFetchQuery с roles', () => {
  const filters = { statuses: [], priority: null, queue: '' }

  it('только qaEngineer', () => {
    expect(buildFetchQuery('u', filters, { assignee: false, reviewer: false, qaEngineer: true })).toBe(
      '"QA-Engineer": u'
    )
  })

  it('все три роли', () => {
    expect(buildFetchQuery('u', filters, { assignee: true, reviewer: true, qaEngineer: true })).toBe(
      '(Assignee: u OR Reviewer: u OR "QA-Engineer": u)'
    )
  })

  it('assignee и qaEngineer', () => {
    expect(buildFetchQuery('u', filters, { assignee: true, reviewer: false, qaEngineer: true })).toBe(
      '(Assignee: u OR "QA-Engineer": u)'
    )
  })
})

describe('groupIssuesByQueue', () => {
  it('группирует задачи по ключу очереди', () => {
    const issues = [
      makeIssue('A-1', 'A', 'Проект А'),
      makeIssue('A-2', 'A', 'Проект А'),
      makeIssue('B-1', 'B', 'Проект Б')
    ]
    const result = groupIssuesByQueue(issues)
    expect(Object.keys(result)).toEqual(['A', 'B'])
    expect(result['A']).toHaveLength(2)
    expect(result['B']).toHaveLength(1)
  })

  it('пустой массив → пустой объект', () => {
    expect(groupIssuesByQueue([])).toEqual({})
  })

  it('одна задача — одна группа', () => {
    const issues = [makeIssue('A-1', 'A', 'Проект А')]
    expect(groupIssuesByQueue(issues)).toEqual({ A: [issues[0]] })
  })

  it('все задачи из одной очереди — один ключ', () => {
    const issues = [makeIssue('A-1', 'A', 'Общая'), makeIssue('A-2', 'A', 'Общая')]
    const result = groupIssuesByQueue(issues)
    expect(Object.keys(result)).toHaveLength(1)
    expect(result['A']).toHaveLength(2)
  })

  it('порядок групп соответствует первому появлению очереди', () => {
    const issues = [makeIssue('C-1', 'C', 'Ц'), makeIssue('A-1', 'A', 'А'), makeIssue('C-2', 'C', 'Ц')]
    expect(Object.keys(groupIssuesByQueue(issues))).toEqual(['C', 'A'])
  })
})

describe('filterQueueItemsWithIssues', () => {
  it('убирает очереди без задач', () => {
    const items = [
      { key: 'EMPTY', state: { issues: [] } },
      { key: 'FULL', state: { issues: [makeIssue('FULL-1', 'FULL', 'Full')] } }
    ]

    expect(filterQueueItemsWithIssues(items).map(item => item.key)).toEqual(['FULL'])
  })
})

describe('getIssuesOrderParam', () => {
  it('приоритет → клаус сортировки языка запросов Tracker', () => {
    expect(getIssuesOrderParam(MY_ISSUES_SORT_MODE.PRIORITY)).toBe('"Sort by": Priority DESC')
  })

  it('дедлайн → клаус сортировки языка запросов Tracker', () => {
    expect(getIssuesOrderParam(MY_ISSUES_SORT_MODE.DEADLINE)).toBe('"Sort by": Deadline ASC')
  })
})
