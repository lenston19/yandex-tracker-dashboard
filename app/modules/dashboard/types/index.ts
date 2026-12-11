import type { Yandex } from '~/core/types/api/yandex-tracker/yandex-tracker.entity'

export interface Weekday {
  weekday: string
  monthDay: string
  shortDate: string
  dateKey: string
  date: Date
  isNewMonth: boolean
  hours: number
  isHoliday: boolean
  items: Yandex.Worklog[]
}
