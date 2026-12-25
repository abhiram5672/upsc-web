import { describe, it } from 'node:test'
import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { getKolkataTodayString } from '../src/lib/kolkata-date'

describe('NCERT chapter completion date uses Asia/Kolkata', () => {
  it('returns the Kolkata calendar date near midnight IST instead of the UTC date', () => {
    // 2026-12-25 18:45:00 UTC === 2026-12-26 00:15:00 IST (UTC+5:30)
    const justAfterMidnightIst = new Date('2026-12-25T18:45:00.000Z')
    assert.strictEqual(justAfterMidnightIst.toISOString().substring(0, 10), '2026-12-25')
    assert.strictEqual(getKolkataTodayString(justAfterMidnightIst), '2026-12-26')

    // 2026-12-25 18:29:59 UTC === 2026-12-25 23:59:59 IST
    const justBeforeMidnightIst = new Date('2026-12-25T18:29:59.000Z')
    assert.strictEqual(getKolkataTodayString(justBeforeMidnightIst), '2026-12-25')

    // 2026-12-25 23:59:00 UTC === 2026-12-26 05:29:00 IST
    const earlyMorningIst = new Date('2026-12-25T23:59:00.000Z')
    assert.strictEqual(earlyMorningIst.toISOString().substring(0, 10), '2026-12-25')
    assert.strictEqual(getKolkataTodayString(earlyMorningIst), '2026-12-26')
  })

  it('uses getKolkataTodayString() for all three doneOn assignments in use-ncert-data.ts', () => {
    const filePath = resolve(process.cwd(), 'src/hooks/use-ncert-data.ts')
    const source = readFileSync(filePath, 'utf8')

    assert.strictEqual(source.includes("from '@/lib/kolkata-date'"), true)
    assert.strictEqual(source.includes('new Date().toISOString().substring(0, 10)'), false)

    const matches = source.match(/getKolkataTodayString\(\)/g) ?? []
    assert.strictEqual(matches.length, 3)
  })
})
