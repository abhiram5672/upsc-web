/**
 * Timezone helpers for Asia/Kolkata (Indian Standard Time, UTC+5:30)
 * Matching DateTime.now() behavior on IST devices in the Flutter app.
 */

export function getKolkataTodayString(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return formatter.format(date) // Returns "YYYY-MM-DD"
}

/**
 * Returns tomorrow's date string in Asia/Kolkata (YYYY-MM-DD)
 */
export function getKolkataTomorrowString(
  todayStr: string = getKolkataTodayString()
): string {
  const [year, month, day] = todayStr.split('-').map(Number)
  const tomorrow = new Date(Date.UTC(year, month - 1, day + 1))
  return tomorrow.toISOString().slice(0, 10)
}

export function getKolkataDateParts(date: Date = new Date()): {
  year: number
  month: number
  day: number
} {
  const str = getKolkataTodayString(date)
  const [year, month, day] = str.split('-').map(Number)
  return { year, month, day }
}

/**
 * Checks if a date string or Date matches today in Asia/Kolkata
 */
export function isSameKolkataDay(
  dateOrStr: string | Date,
  kolkataTodayStr: string = getKolkataTodayString()
): boolean {
  if (typeof dateOrStr === 'string') {
    // If it's already a date string YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateOrStr)) {
      return dateOrStr === kolkataTodayStr
    }
    // If it has timestamp / ISO string
    const d = new Date(dateOrStr)
    return getKolkataTodayString(d) === kolkataTodayStr
  }
  return getKolkataTodayString(dateOrStr) === kolkataTodayStr
}

export function getKolkataLeaderboardRanges(date: Date = new Date()): {
  daily: { start: string; end: string }
  weekly: { start: string; end: string }
  monthly: { start: string; end: string }
} {
  const todayStr = getKolkataTodayString(date)
  const { year, month, day } = getKolkataDateParts(date)

  // Calendar date in UTC matching the current Kolkata day
  const d = new Date(Date.UTC(year, month - 1, day))
  const dayOfWeek = d.getUTCDay() // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = (dayOfWeek + 6) % 7

  const monday = new Date(d)
  monday.setUTCDate(d.getUTCDate() - diffToMonday)

  const sunday = new Date(monday)
  sunday.setUTCDate(monday.getUTCDate() + 6)

  const mondayStr = monday.toISOString().slice(0, 10)
  const sundayStr = sunday.toISOString().slice(0, 10)

  const monthStartStr = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const monthEndStr = `${year}-${String(month).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`

  return {
    daily: { start: todayStr, end: todayStr },
    weekly: { start: mondayStr, end: sundayStr },
    monthly: { start: monthStartStr, end: monthEndStr },
  }
}

