import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import { SUPPORT_COFFEE_URL, SUPPORT_TELEGRAM_URL } from '../src/lib/constants/support'
import {
  COFFEE_ALLOWED_ROUTES,
  COFFEE_LAST_SHOWN_KEY,
  isCoffeeRouteAllowed,
  normalizeCoffeeRoute,
} from '../src/components/shared/coffee-button'

describe('Coffee Button Feature & Animation Audit', () => {
  it('1. verifies SUPPORT_COFFEE_URL constant and preserves SUPPORT_TELEGRAM_URL', () => {
    assert.strictEqual(
      SUPPORT_COFFEE_URL,
      'https://buymeacoffee.com/revizora',
      'SUPPORT_COFFEE_URL must match https://buymeacoffee.com/revizora'
    )
    assert.ok(SUPPORT_TELEGRAM_URL, 'SUPPORT_TELEGRAM_URL must remain defined')
  })

  it('2. verifies CoffeeButton component has correct link, target, rel, and aria-label', () => {
    const compPath = path.join(
      process.cwd(),
      'src/components/shared/coffee-button.tsx'
    )
    const content = fs.readFileSync(compPath, 'utf8')

    assert.ok(
      content.includes('href={SUPPORT_COFFEE_URL}'),
      'Must link to SUPPORT_COFFEE_URL'
    )
    assert.ok(
      content.includes('target="_blank"'),
      'Must have target="_blank"'
    )
    assert.ok(
      content.includes('rel="noopener noreferrer"'),
      'Must have rel="noopener noreferrer"'
    )
    assert.ok(
      content.includes('aria-label="Buy me a coffee"'),
      'Must have aria-label="Buy me a coffee"'
    )
  })

  it('3. verifies CoffeeButton is mounted only for allowed routes (/, /today, /revise, /focus, /syllabus), handles trailing slashes, and rejects disallowed routes', () => {
    const expectedRoutes = ['/', '/today', '/revise', '/focus', '/syllabus']
    assert.deepStrictEqual(
      Array.from(COFFEE_ALLOWED_ROUTES).sort(),
      expectedRoutes.sort(),
      'COFFEE_ALLOWED_ROUTES must contain exactly /, /today, /revise, /focus, and /syllabus'
    )

    // Verify "/" is allowed
    assert.strictEqual(isCoffeeRouteAllowed('/'), true, '"/" must be allowed')

    // Verify "/" with trailing slash is allowed ("//" normalizes to "/")
    assert.strictEqual(
      isCoffeeRouteAllowed('//'),
      true,
      '"/" with a trailing slash ("//") must be allowed'
    )
    assert.strictEqual(
      normalizeCoffeeRoute('/'),
      '/',
      'Root "/" must normalize to "/"'
    )
    assert.strictEqual(
      normalizeCoffeeRoute('//'),
      '/',
      'Root with trailing slash "//" must normalize to "/"'
    )

    // Verify other allowed routes with and without trailing slash
    assert.strictEqual(isCoffeeRouteAllowed('/today'), true, '"/today" must be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/today/'), true, '"/today/" must be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/revise'), true, '"/revise" must be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/revise/'), true, '"/revise/" must be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/focus'), true, '"/focus" must be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/focus/'), true, '"/focus/" must be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/syllabus'), true, '"/syllabus" must be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/syllabus/'), true, '"/syllabus/" must be allowed')

    // Verify /settings, /login, and /profile are NOT allowed
    assert.strictEqual(isCoffeeRouteAllowed('/settings'), false, '"/settings" must NOT be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/settings/'), false, '"/settings/" must NOT be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/login'), false, '"/login" must NOT be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/login/'), false, '"/login/" must NOT be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/profile'), false, '"/profile" must NOT be allowed')
    assert.strictEqual(isCoffeeRouteAllowed('/profile/'), false, '"/profile/" must NOT be allowed')

    const disallowedRoutes = [
      '/login',
      '/signup',
      '/settings',
      '/profile',
      '/groups',
      '/analytics',
      '/ncert',
      '/pts',
      '/pts-tests',
      '/classes',
      '/notifications',
    ]

    for (const route of disallowedRoutes) {
      assert.strictEqual(
        isCoffeeRouteAllowed(route),
        false,
        `Route ${route} must NOT be allowed`
      )
      assert.strictEqual(
        (COFFEE_ALLOWED_ROUTES as readonly string[]).includes(route),
        false,
        `Route ${route} must NOT be in COFFEE_ALLOWED_ROUTES`
      )
    }
  })

  it('4. verifies float, steam, glow, and wiggle animations and that reduced motion turns them off', () => {
    const compPath = path.join(
      process.cwd(),
      'src/components/shared/coffee-button.tsx'
    )
    const compContent = fs.readFileSync(compPath, 'utf8')
    const globalsPath = path.join(process.cwd(), 'src/app/globals.css')
    const globalsContent = fs.readFileSync(globalsPath, 'utf8')

    // Keyframes existence
    for (const file of [compContent, globalsContent]) {
      assert.ok(file.includes('@keyframes coffee-float'), 'Must define @keyframes coffee-float')
      assert.ok(file.includes('@keyframes coffee-glow'), 'Must define @keyframes coffee-glow')
      assert.ok(file.includes('@keyframes coffee-wiggle'), 'Must define @keyframes coffee-wiggle')
      assert.ok(file.includes('@keyframes coffee-steam'), 'Must define @keyframes coffee-steam')
    }

    // Verify reduced motion turns float, steam, glow, and wiggle off
    for (const file of [compContent, globalsContent]) {
      assert.ok(
        file.includes('prefers-reduced-motion: reduce'),
        'Must contain prefers-reduced-motion: reduce block'
      )
      assert.ok(
        file.includes('.animate-coffee-float') && file.includes('animation: none !important'),
        'Float must be disabled in prefers-reduced-motion'
      )
      assert.ok(
        file.includes('.animate-coffee-glow') && file.includes('animation: none !important'),
        'Glow must be disabled in prefers-reduced-motion'
      )
      assert.ok(
        file.includes('.animate-coffee-wiggle') && file.includes('animation: none !important'),
        'Wiggle must be disabled in prefers-reduced-motion'
      )
      assert.ok(
        file.includes('.coffee-steam-1') && file.includes('animation: none !important'),
        'Steam wisps must be disabled in prefers-reduced-motion'
      )
    }
  })

  it('5. verifies position calculation matches To-do button dimensions with 12px gap', () => {
    const todoPath = path.join(
      process.cwd(),
      'src/components/features/todos/todo-fab.tsx'
    )
    const todoContent = fs.readFileSync(todoPath, 'utf8')
    const coffeePath = path.join(
      process.cwd(),
      'src/components/shared/coffee-button.tsx'
    )
    const coffeeContent = fs.readFileSync(coffeePath, 'utf8')

    // To-do button position: bottom-20 (80px), lg:bottom-8 (32px), height 56px, z-40
    assert.ok(todoContent.includes('bottom-20'), 'Todo button has bottom-20 (80px)')
    assert.ok(todoContent.includes('lg:bottom-8'), 'Todo button has lg:bottom-8 (32px)')
    assert.ok(todoContent.includes('h-[56px]'), 'Todo button has height 56px')
    assert.ok(todoContent.includes('z-40'), 'Todo button has z-40')

    // 80px + 56px + 12px = 148px (bottom-[148px])
    // 32px + 56px + 12px = 100px (lg:bottom-[100px])
    assert.ok(
      coffeeContent.includes('bottom-[148px]'),
      'Coffee button must have calculated mobile bottom-[148px] (80 + 56 + 12)'
    )
    assert.ok(
      coffeeContent.includes('lg:bottom-[100px]'),
      'Coffee button must have calculated desktop lg:bottom-[100px] (32 + 56 + 12)'
    )
    assert.ok(coffeeContent.includes('z-40'), 'Coffee button must share z-40 layer with To-do button')
  })

  it('6. verifies text shows only when last shown is more than 60s ago or missing with try/catch', () => {
    const coffeePath = path.join(
      process.cwd(),
      'src/components/shared/coffee-button.tsx'
    )
    const content = fs.readFileSync(coffeePath, 'utf8')

    // Storage key check
    assert.strictEqual(
      COFFEE_LAST_SHOWN_KEY,
      'upsc_coffee_last_shown',
      'Storage key must be upsc_coffee_last_shown'
    )
    assert.ok(
      content.includes('COFFEE_LAST_SHOWN_KEY') || content.includes('upsc_coffee_last_shown'),
      'Must use sessionStorage key upsc_coffee_last_shown'
    )

    // 60-second condition check
    assert.ok(
      content.includes('60000') || content.includes('REPEAT_INTERVAL_MS'),
      'Must check 60000ms (60s) threshold'
    )
    assert.ok(
      content.includes('now - lastShown >=') || content.includes('now - lastShown >'),
      'Must check if elapsed time exceeds 60s'
    )

    // Try-catch wrapping
    assert.ok(
      content.includes('try {') && content.includes('} catch'),
      'sessionStorage operations must be wrapped in try/catch'
    )

    // Timer cleanup verification
    assert.ok(
      content.includes('clearInterval(intervalTimer)') || content.includes('clearTimeout'),
      'Timers must be cleared on unmount'
    )
  })

  it('7. verifies layout mounts CoffeeButton alongside TodoFab', () => {
    const layoutPath = path.join(
      process.cwd(),
      'src/app/(app)/layout.tsx'
    )
    const content = fs.readFileSync(layoutPath, 'utf8')

    assert.ok(
      content.includes('<CoffeeButton />'),
      'App layout must mount CoffeeButton'
    )
    assert.ok(
      content.includes('<TodoFab />'),
      'App layout must preserve TodoFab'
    )
  })
})
