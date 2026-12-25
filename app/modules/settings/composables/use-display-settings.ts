import type { HeatmapWeeks } from '../types'
import { DEFAULT_ISSUE_STATUSES } from '~/core/constants/issues'
import type { IssueRole } from '~/core/utils/my-issues'

export function useDisplaySettings() {
  const heatmap = reactive<{
    show: boolean
    weeks: HeatmapWeeks
  }>({
    show: true,
    weeks: 53
  })

  const myIssues = reactive<{
    show: boolean
    statuses: string[]
    statusesByRole: Record<IssueRole, string[] | null>
    roles: {
      assignee: boolean
      reviewer: boolean
      qaEngineer: boolean
    }
    display: {
      priority: boolean
      status: boolean
      assignee: boolean
      reviewer: boolean
      qaEngineer: boolean
      estimation: boolean
      deadline: boolean
    }
  }>({
    show: true,
    statuses: [...DEFAULT_ISSUE_STATUSES],
    statusesByRole: { assignee: null, reviewer: null, qaEngineer: null },
    roles: {
      assignee: true,
      reviewer: false,
      qaEngineer: false
    },
    display: {
      priority: true,
      status: true,
      assignee: false,
      reviewer: false,
      qaEngineer: false,
      estimation: false,
      deadline: false
    }
  })

  const accuracyWidget = reactive<{ show: boolean }>({
    show: true
  })

  return {
    heatmap,
    myIssues,
    accuracyWidget
  }
}
