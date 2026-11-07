import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import { SUPPORT_TELEGRAM_URL } from '../src/lib/constants/support'

describe('Support Telegram Links & UI Audit', () => {
  it('1. exports SUPPORT_TELEGRAM_URL constant with valid URL', () => {
    assert.ok(SUPPORT_TELEGRAM_URL, 'SUPPORT_TELEGRAM_URL should be defined')
    assert.match(
      SUPPORT_TELEGRAM_URL,
      /^https?:\/\//,
      'SUPPORT_TELEGRAM_URL must be an HTTP/HTTPS URL'
    )
  })

  it('2. verifies Login page has Telegram button below the form with required security attributes', () => {
    const loginFilePath = path.join(process.cwd(), 'src/app/(auth)/login/page.tsx')
    const content = fs.readFileSync(loginFilePath, 'utf8')

    // Must import the constant
    assert.ok(
      content.includes("from '@/lib/constants/support'"),
      'Login page must import SUPPORT_TELEGRAM_URL from support constants'
    )
    assert.ok(
      content.includes('SUPPORT_TELEGRAM_URL'),
      'Login page must use SUPPORT_TELEGRAM_URL'
    )

    // Button text check
    assert.ok(
      content.includes('Any issues? Ask here'),
      'Login page must contain button text "Any issues? Ask here"'
    )

    // Must have security attributes
    assert.ok(
      content.includes('target="_blank"'),
      'Login page link must have target="_blank"'
    )
    assert.ok(
      content.includes('rel="noopener noreferrer"'),
      'Login page link must have rel="noopener noreferrer"'
    )

    // Verify button is placed BELOW the form, NOT inside the form
    const formEndIndex = content.indexOf('</form>')
    const telegramButtonIndex = content.indexOf('Any issues? Ask here')
    assert.ok(
      formEndIndex !== -1,
      'Login page must contain closing form tag </form>'
    )
    assert.ok(
      telegramButtonIndex !== -1,
      'Login page must contain Telegram support button'
    )
    assert.ok(
      telegramButtonIndex > formEndIndex,
      'Telegram support button MUST be placed after </form> so it does not interfere with the form'
    )
  })

  it('3. verifies Settings page has Telegram group card with GlassCard and responsive layout', () => {
    const settingsFilePath = path.join(
      process.cwd(),
      'src/components/features/settings/settings-view.tsx'
    )
    const content = fs.readFileSync(settingsFilePath, 'utf8')

    // Must import the constant
    assert.ok(
      content.includes("from '@/lib/constants/support'"),
      'Settings page must import SUPPORT_TELEGRAM_URL from support constants'
    )
    assert.ok(
      content.includes('SUPPORT_TELEGRAM_URL'),
      'Settings page must use SUPPORT_TELEGRAM_URL'
    )

    // Title and button text
    assert.ok(
      content.includes('Join our Telegram group'),
      'Settings page must contain card title "Join our Telegram group"'
    )
    assert.ok(
      content.includes('Join Group'),
      'Settings page button text must be short, friendly English'
    )

    // Must have security attributes
    assert.ok(
      content.includes('target="_blank"'),
      'Settings link must have target="_blank"'
    )
    assert.ok(
      content.includes('rel="noopener noreferrer"'),
      'Settings link must have rel="noopener noreferrer"'
    )

    // Layout check: GlassCard and responsive placement (flex-col sm:flex-row)
    assert.ok(
      content.includes('flex flex-col sm:flex-row'),
      'Settings card must be responsive (button on right or below on mobile)'
    )
  })
})
