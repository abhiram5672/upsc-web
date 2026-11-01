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
