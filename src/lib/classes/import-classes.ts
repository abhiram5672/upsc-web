import { createClient } from '@/lib/supabase/client'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClassUploadItem } from './upload-schema'
import { insertClass } from '@/lib/rpc/classes'

export interface ImportClassesResult {
  classes_added: number
  venueDropped?: boolean
}

export async function importTimetableSchedule(
  items: ClassUploadItem[],
  client?: SupabaseClient
): Promise<ImportClassesResult> {
  const supabase = client ?? createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('Not authenticated')
  }

  let classesAdded = 0
  let anyVenueDropped = false

  for (const item of items) {
    const { error, venueDropped } = await insertClass(supabase, {
      user_id: user.id,
      class_date: item.class_date,
      start_time: item.start_time,
      end_time: item.end_time,
      subject: item.subject,
      teacher: item.teacher,
      venue: item.venue,
      status: 'Pending',
      sync_to_calendar: false,
    })

    if (error) {
      throw error
    }

    classesAdded++
    if (venueDropped) {
      anyVenueDropped = true
    }
  }

  return {
    classes_added: classesAdded,
    venueDropped: anyVenueDropped,
  }
}
