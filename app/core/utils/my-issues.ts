import type { Yandex } from '../types/api/yandex-tracker/yandex-tracker.entity'
import { DEFAULT_ISSUE_STATUSES } from '../constants/issues'

export type IssuesSortMode = 'priority' | 'deadline'

export interface IssueFilters {
  statuses: string[]
  priority: string | null
  queue: string
  search?: string
}

export interface IssueRoles {
  assignee: boolean
  reviewer: boolean
  qaEngineer: boolean
}

export type IssueRole = keyof IssueRoles
export type IssueRoleFilter = 'all' | IssueRole
export type RoleStatuses = Record<IssueRole, string[]>
export type IssueStatusCatalog = { key: string; name: string }[]

export const getDefaultRoleStatuses = (role: IssueRole, catalog: IssueStatusCatalog = []): string[] => {
  if (role === 'assignee') return [...DEFAULT_ISSUE_STATUSES]
  const keys = role === 'reviewer' ? ['review'] : ['testing']
  const names =
    role === 'reviewer'
      ? ['на ревью']
      : ['тестирование', 'готово к тестированию', 'готов к тестированию', 'можно тестировать']
  if (!catalog.length) return keys
  return catalog
    .filter(status => keys.includes(status.key) || names.includes(status.name.trim().toLowerCase()))
    .map(status => status.key)
}

export const ISSUE_ROLE_OPTIONS: { value: IssueRole; label: string }[] = [
  { value: 'assignee', label: 'Исполнитель' },
  { value: 'reviewer', label: 'Ревью' },
  { value: 'qaEngineer', label: 'QA' }
]

export const getEffectiveIssueRoles = (roles: IssueRoles, filter: IssueRoleFilter): IssueRoles =>
  filter === 'all' || !roles[filter]
    ? Object.values(roles).some(Boolean)
      ? roles
      : { assignee: true, reviewer: false, qaEngineer: false }
    : { assignee: filter === 'assignee', reviewer: filter === 'reviewer', qaEngineer: filter === 'qaEngineer' }

export const getIssueUserRoles = (
  issue: Yandex.Issue,
  user?: Pick<Yandex.MySelf, 'trackerUid' | 'self'> | null
): IssueRole[] =>
  ISSUE_ROLE_OPTIONS.map(option => option.value).filter(role => {
    const member = issue[role]
    return !!member && !!user && (member.id === String(user.trackerUid) || (!!user.self && member.self === user.self))
  })

export const getAssigneeStatuses = (legacy: string[], selected?: string[] | null): string[] =>
  selected ?? (legacy.length ? legacy : ['open', 'rediscovered'])

export const hideDisplayedUserRoles = <T extends IssueRoles>(
  display: T,
  roles: IssueRole[]
): Omit<T, IssueRole> & IssueRoles => ({
  ...display,
  assignee: display.assignee && !roles.includes('assignee'),
  reviewer: display.reviewer && !roles.includes('reviewer'),
  qaEngineer: display.qaEngineer && !roles.includes('qaEngineer')
})

const ROLE_FIELD: Record<keyof IssueRoles, string> = {
  assignee: 'Assignee',
  reviewer: 'Reviewer',
  qaEngineer: 'QA-Engineer'
}

export const buildRoleStatusQuery = (login: string, roles: IssueRoles, statuses: RoleStatuses): string => {
  const clauses = ISSUE_ROLE_OPTIONS.map(option => option.value)
    .filter(role => roles[role] && statuses[role].length)
    .map(role => {
      const field = ROLE_FIELD[role]
      const statusValues = statuses[role].map(key =>
        /^[\w-]+$/.test(key) ? key : `"${key.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
      )
      return `${field.includes('-') ? `"${field}"` : field}: ${login} AND Status: ${statusValues.join(', ')}`
    })
  return clauses.length > 1 ? `(${clauses.map(clause => `(${clause})`).join(' OR ')})` : (clauses[0] ?? '')
}

export const buildFetchQuery = (login: string, filters: IssueFilters, roles?: IssueRoles): string => {
  const activeRoles = roles
    ? (Object.keys(roles) as (keyof IssueRoles)[]).filter(k => roles[k])
    : (['assignee'] as (keyof IssueRoles)[])

  const roleParts = activeRoles.map(r => {
    const field = ROLE_FIELD[r]
    const quotedField = field.includes('-') ? `"${field}"` : field
    return `${quotedField}: ${login}`
  })
  const roleClause = roleParts.length > 1 ? `(${roleParts.join(' OR ')})` : (roleParts[0] ?? `Assignee: ${login}`)

  const parts = [roleClause]
  if (filters.statuses.length) parts.push(`Status: ${filters.statuses.join(', ')}`)
  if (filters.priority) parts.push(`Priority: ${filters.priority}`)
  if (filters.queue) parts.push(`Queue: ${filters.queue}`)
  if (filters.search?.trim()) {
    const escapedSearch = filters.search.trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    parts.push(`Summary: "${escapedSearch}"`)
  }
  return parts.join(' ')
}

const SORT_CLAUSE_MAP: Record<IssuesSortMode, string> = {
  priority: '"Sort by": Priority DESC',
  deadline: '"Sort by": Deadline ASC'
}

export const getIssuesOrderParam = (sortMode: IssuesSortMode): string => SORT_CLAUSE_MAP[sortMode]

const PRIORITY_WEIGHT: Record<string, number> = {
  critical: 0,
  blocker: 0,
  major: 1,
  normal: 2,
  minor: 3,
  trivial: 4
}

export const getPriorityWeight = (issue: Yandex.Issue): number => {
  const key = issue.priority?.key?.toLowerCase() ?? ''
  const display = issue.priority?.display?.toLowerCase() ?? ''
  if (key in PRIORITY_WEIGHT) return PRIORITY_WEIGHT[key]!
  if (display.includes('критич') || display.includes('blocker')) return 0
  if (display.includes('высок') || display.includes('major')) return 1
  if (display.includes('средн') || display.includes('normal')) return 2
  return 3
}

type BadgeColor = 'primary' | 'info' | 'success' | 'warning' | 'error' | 'secondary' | 'neutral'

export const getStatusColor = (status: Yandex.BaseWithKey): BadgeColor => {
  const key = (status.key ?? '').toLowerCase()
  const display = status.display.toLowerCase()
  if (key === 'inprogress' || display.includes('работ')) return 'primary'
  if (key === 'open' || display.includes('открыт')) return 'info'
  if (['closed', 'resolved'].includes(key) || display.includes('закрыт') || display.includes('решён')) return 'success'
  if (['rejected', 'cancelled', 'wontfix'].includes(key) || display.includes('отклон') || display.includes('отмен'))
    return 'error'
  if (['needinfo', 'rediscovered'].includes(key) || display.includes('нужна инф') || display.includes('переоткрыт'))
    return 'warning'
  if (['testing', 'review'].includes(key) || display.includes('тест') || display.includes('ревью')) return 'secondary'
  return 'neutral'
}

export const groupIssuesByQueue = (issues: Yandex.Issue[]): Record<string, Yandex.Issue[]> => {
  return issues.reduce<Record<string, Yandex.Issue[]>>((acc, issue) => {
    const key = issue.queue.key
    if (!acc[key]) acc[key] = []
    acc[key].push(issue)
    return acc
  }, {})
}

export const QUEUE_PREVIEW_SIZE = 5

export const filterQueueItemsWithIssues = <T extends { state: { issues: Yandex.Issue[] } }>(items: T[]): T[] =>
  items.filter(item => item.state.issues.length > 0)

const STATUS_SORT_ORDER: Record<string, number> = {
  inProgress: 0,
  review: 1,
  testing: 2,
  rediscovered: 3,
  open: 4,
  needInfo: 5
}

export const sortByStatusPriority = (issues: Yandex.Issue[]): Yandex.Issue[] =>
  [...issues].sort((a, b) => {
    const wa = STATUS_SORT_ORDER[a.status.key] ?? 99
    const wb = STATUS_SORT_ORDER[b.status.key] ?? 99
    return wa - wb
  })
