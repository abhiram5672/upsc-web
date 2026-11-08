import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import { formatKolkataDateLong } from '../src/lib/kolkata-date'

describe('Global Page Header Text Removal & Layout Audit', () => {
  const readComponent = (relPath: string) =>
    fs.readFileSync(path.join(process.cwd(), relPath), 'utf8')

  it('1. today-view.tsx: restores date & weekday line above heading, removes label and pill', () => {
    const src = readComponent('src/components/features/today/today-view.tsx').replace(/\r\n/g, '\n')
    // Label and pill removed
    assert.strictEqual(src.includes('Today in Asia/Kolkata'), false)
    assert.strictEqual(src.includes('px-2.5 py-0.5 rounded-full'), false)
    // Date & weekday line present above heading
    assert.ok(
      src.includes('formatKolkataDateLong'),
      'today-view.tsx must use formatKolkataDateLong helper'
    )
    assert.ok(
      src.includes('{formattedToday}'),
      'today-view.tsx must render {formattedToday}'
    )
    assert.ok(
      src.includes('<p className="text-[13px] sm:text-[14px] font-normal text-slate-500 dark:text-slate-400 mb-1">\n              {formattedToday}\n            </p>'),
      'today-view.tsx must render muted date paragraph directly above heading'
    )
    assert.ok(
      src.includes("Today's Schedule") || src.includes('Today&apos;s Schedule'),
      'Heading must be preserved'
    )
  })

  it('1b. formatKolkataDateLong helper formats weekday and date in Asia/Kolkata', () => {
    // Exact format check for a fixed date
    const formatted = formatKolkataDateLong('2026-11-08')
    assert.strictEqual(formatted, 'Sunday, 8 November 2026')

    const leapYearFormatted = formatKolkataDateLong('2024-02-29')
    assert.strictEqual(leapYearFormatted, 'Thursday, 29 February 2024')

    // Calling without arguments produces a non-empty string in Kolkata timezone
    const nowFormatted = formatKolkataDateLong()
    assert.ok(nowFormatted.length > 10)
    assert.match(nowFormatted, /^[A-Z][a-z]+,\s+\d{1,2}\s+[A-Z][a-z]+\s+\d{4}$/)
  })

  it('2. revise-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/revise/revise-view.tsx')
    assert.strictEqual(src.includes('Spaced Repetition Schedule'), false)
    assert.strictEqual(src.includes('Due Right Now'), false)
    assert.strictEqual(src.includes('Ebbinghaus forgetting curve intervals'), false)
    assert.ok(src.includes('Revision Queues'))
  })

  it('3. focus-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/focus/focus-view.tsx')
    assert.strictEqual(src.includes('Deep Work &amp; Pomodoro Engine'), false)
    assert.strictEqual(src.includes('Logged Today'), false)
    assert.strictEqual(src.includes('Zero-distraction study sessions synced across devices'), false)
    assert.ok(src.includes('Focus Timer'))
  })

  it('4. syllabus-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/syllabus/syllabus-view.tsx')
    assert.strictEqual(src.includes('UPSC Civil Services Examination'), false)
    assert.strictEqual(src.includes('Topics Mastered'), false)
    assert.strictEqual(src.includes('Micro-topic master tracker with automated spaced revisions'), false)
    assert.ok(src.includes('Syllabus Coverage'))
  })

  it('5. pts-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/pts/pts-view.tsx')
    assert.strictEqual(src.includes('Evaluation &amp; Revisions'), false)
    assert.strictEqual(src.includes('Exam Module'), false)
    assert.strictEqual(src.includes('Sectional exam coverage, exam syllabus breakdown'), false)
    assert.ok(src.includes('Exam Series &amp; Revisions') || src.includes('Exam Series & Revisions'))
  })

  it('6. classes-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/classes/classes-view.tsx')
    assert.strictEqual(src.includes('Coaching &amp; Lecture Schedule'), false)
    assert.strictEqual(src.includes('Attended Today'), false)
    assert.strictEqual(src.includes('Track attendance and dynamically adjust daily self-study targets'), false)
    assert.ok(src.includes('Classes &amp; Lectures') || src.includes('Classes & Lectures'))
  })

  it('7. ncert-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/ncert/ncert-view.tsx')
    assert.strictEqual(src.includes('Foundational Reading &amp; Base Building'), false)
    assert.strictEqual(src.includes('Chapters ('), false)
    assert.strictEqual(src.includes('Class 6 to 12 textbook chapters across History'), false)
    assert.ok(src.includes('NCERT Tracker'))
  })

  it('8. groups-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/groups/groups-view.tsx')
    assert.strictEqual(src.includes('Peer Accountability &amp; Motivation'), false)
    assert.strictEqual(src.includes('Active Groups'), false)
    assert.strictEqual(src.includes('Connect with fellow UPSC aspirants, track live focus'), false)
    assert.ok(src.includes('Study Groups'))
  })

  it('9. analytics-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/analytics/analytics-view.tsx')
    assert.strictEqual(src.includes('Performance &amp; Time Insights'), false)
    assert.strictEqual(src.includes('Day Study Streak'), false)
    assert.strictEqual(src.includes('Time distribution, daily focus consistency'), false)
    assert.ok(src.includes('Study Analytics'))
  })

  it('10. settings-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/settings/settings-view.tsx')
    assert.strictEqual(src.includes('Configuration &amp; Personalization'), false)
    assert.strictEqual(src.includes('Settings v2.0'), false)
    assert.strictEqual(src.includes('Customize spaced repetition gaps, themes, daily study targets, and account'), false)
    assert.ok(src.includes('App Settings'))
  })

  it('11. profile-view.tsx: label, pill & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/profile/profile-view.tsx')
    assert.strictEqual(src.includes('Account &amp; Identity'), false)
    assert.strictEqual(src.includes('Profile</span>'), false)
    assert.strictEqual(src.includes('Customize your display name and choose your study avatar'), false)
    assert.ok(src.includes('User Profile'))
  })

  it('12. notifications-view.tsx: label & subtitle removed, heading preserved', () => {
    const src = readComponent('src/components/features/notifications/notifications-view.tsx')
    assert.strictEqual(src.includes('Alerts &amp; Activity'), false)
    assert.strictEqual(src.includes('All received squad wake-up pokes, study break reminders'), false)
    assert.ok(src.includes('Notifications'))
  })
})
