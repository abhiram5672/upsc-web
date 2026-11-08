export interface ClassUploadItem {
  class_date: string // YYYY-MM-DD
  start_time: string // HH:MM:00
  end_time: string   // HH:MM:00
  subject: string
  teacher?: string
  venue?: string
}

export interface ParseTimetableCounts {
  classes: number
}

export interface ParseTimetableResult {
  items: ClassUploadItem[]
  errors: string[]
  counts: ParseTimetableCounts
}
