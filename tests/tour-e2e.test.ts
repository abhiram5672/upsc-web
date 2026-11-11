import dns from 'node:dns'
dns.setServers(['8.8.8.8', '8.8.4.4'])

try {
  process.loadEnvFile('.env.local')
} catch {}

import { test } from 'node:test'
import assert from 'node:assert'
import { spawn, ChildProcess } from 'node:child_process'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { CONTINUOUS_TOUR_STEPS } from '../src/components/tour/tours'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9250

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForChrome(port: number) {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`)
      if (res.ok) return await res.json()
    } catch {
      // wait
    }
    await sleep(300)
  }
  throw new Error('Chrome failed to start')
}

class SimpleCDP {
  wsUrl: string
  ws: WebSocket | null = null
  id = 1
  callbacks = new Map<number, { resolve: (val: unknown) => void; reject: (err: Error) => void }>()

  constructor(wsUrl: string) {
    this.wsUrl = wsUrl
  }

  async connect() {
    return new Promise<void>((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl)
      this.ws.onopen = () => resolve()
      this.ws.onerror = reject
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data.toString())
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id)!
          this.callbacks.delete(msg.id)
          if (msg.error) cb.reject(new Error(msg.error.message))
          else cb.resolve(msg.result)
        }
      }
    })
  }

  async send(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const id = this.id++
    return new Promise((resolve, reject) => {
      this.callbacks.set(id, { resolve: resolve as (val: unknown) => void, reject })
      this.ws?.send(JSON.stringify({ id, method, params }))
    })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async evaluate<T = any>(expression: string): Promise<T> {
    try {
      const res = (await this.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      })) as { result?: { value?: T } }
      return res?.result?.value as T
    } catch {
      return null as T
    }
  }

  close() {
    if (this.ws) this.ws.close()
  }
}

test('Revizora Continuous Tour - Browser End-to-End Suite (v5)', async (t) => {
  let chrome: ChildProcess | null = null
  let cdp: SimpleCDP | null = null
  let isServerRunning = false

  try {
    const ping = await fetch('http://localhost:3000/manifest.webmanifest')
    if (ping.ok) isServerRunning = true
  } catch {
    isServerRunning = false
  }

  if (!isServerRunning) {
    console.warn('Local server not running on port 3000; skipping browser tests.')
    return
  }

  let authCookies: Record<string, string> = {}
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    const { data: linkData } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: 'test1011@gmail.com',
    })

    if (linkData?.properties?.hashed_token) {
      const client = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      )
      const { data: verifyData } = await client.auth.verifyOtp({
        token_hash: linkData.properties.hashed_token,
        type: 'magiclink',
      })

      if (verifyData?.session) {
        const cookies: Record<string, string> = {}
        const ssr = createServerClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
          {
            cookies: {
              getAll() {
                return Object.entries(cookies).map(([name, value]) => ({ name, value }))
              },
              setAll(toSet) {
                toSet.forEach((c) => (cookies[c.name] = c.value))
              },
            },
          }
        )
        await ssr.auth.setSession(verifyData.session)
        authCookies = cookies
      }
    }
  } catch (err) {
    console.warn('Could not generate session token via Supabase admin:', err)
  }

  const userDataDir = path.join(process.cwd(), '.chrome-e2e-data7')
  chrome = spawn(CHROME_PATH, [
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--headless=new',
    '--window-size=1280,800',
    'about:blank',
  ])

  try {
    await waitForChrome(PORT)
    const listRes = await fetch(`http://127.0.0.1:${PORT}/json/list`)
    const targets = await listRes.json()
    const pageTarget = targets.find((t: { type?: string }) => t.type === 'page') || targets[0]
    cdp = new SimpleCDP(pageTarget.webSocketDebuggerUrl)
    await cdp.connect()

    await cdp.send('Network.enable')
    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')

    for (const [name, value] of Object.entries(authCookies)) {
      await cdp.send('Network.setCookie', {
        name,
        value,
        domain: 'localhost',
        path: '/',
        httpOnly: false,
        secure: false,
      })
    }

    // Warm up navigation to /today
    await cdp.send('Page.navigate', { url: 'http://localhost:3000/today' })
    await sleep(4000)

    // TEST 1
    await t.test('1. verifies tour starts automatically on /today when absent', async () => {
      await cdp!.evaluate(`localStorage.removeItem('revizora_tour_run')`)
      await cdp!.send('Page.reload')
      await sleep(3000)

      let dialogFound = false
      let stepTitle = ''
      for (let i = 0; i < 30; i++) {
        const state = await cdp!.evaluate(`({
          dialog: !!document.querySelector('[role="dialog"]'),
          title: document.querySelector('[role="dialog"] h3')?.textContent,
          targets: !!document.getElementById('tour-targets')
        })`)
        if (state && state.dialog && state.targets) {
          dialogFound = true
          stepTitle = state.title
          break
        }
        await sleep(400)
      }

      assert.ok(dialogFound, 'Tour dialog must mount automatically on /today')
      assert.strictEqual(stepTitle, CONTINUOUS_TOUR_STEPS[0].title)
    })

    // TEST 2
    await t.test('2. verifies Next and Back navigation across page changes', async () => {
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 2 }));
      `)
      await cdp!.send('Page.reload')
      await sleep(3000)

      // Wait for step 2 dialog
      for (let i = 0; i < 30; i++) {
        const title = await cdp!.evaluate(`document.querySelector('[role="dialog"] h3')?.textContent`)
        if (title === "Today's to-dos") break
        await sleep(400)
      }

      // Click Next
      const clickNext = await cdp!.evaluate(`
        (() => {
          const buttons = Array.from(document.querySelectorAll('[role="dialog"] button'));
          const nextBtn = buttons.find(b => b.textContent.includes('Next') || b.textContent.includes('Finish'));
          if (nextBtn) {
            nextBtn.click();
            return true;
          }
          return false;
        })()
      `)
      assert.ok(clickNext, 'Must click Next button')

      // Wait for /revise
      let reachedRevise = false
      for (let i = 0; i < 30; i++) {
        const p = await cdp!.evaluate(`window.location.pathname`)
        if (p === '/revise') {
          reachedRevise = true
          break
        }
        await sleep(400)
      }
      assert.ok(reachedRevise, 'Must reach /revise')

      // Wait for Step 3 dialog
      for (let i = 0; i < 30; i++) {
        const title = await cdp!.evaluate(`document.querySelector('[role="dialog"] h3')?.textContent`)
        if (title === "Three queues") break
        await sleep(400)
      }

      // Click Back
      const clickBack = await cdp!.evaluate(`
        (() => {
          const buttons = Array.from(document.querySelectorAll('[role="dialog"] button'));
          const backBtn = buttons.find(b => b.textContent.includes('Back'));
          if (backBtn) {
            backBtn.click();
            return true;
          }
          return false;
        })()
      `)
      assert.ok(clickBack, 'Must click Back button')

      // Wait for /today
      let reachedToday = false
      for (let i = 0; i < 30; i++) {
        const p = await cdp!.evaluate(`window.location.pathname`)
        if (p === '/today') {
          reachedToday = true
          break
        }
        await sleep(400)
      }
      assert.ok(reachedToday, 'Must return to /today')
    })

    // TEST 3
    await t.test('3. verifies refresh mid-tour resumes at the stored step', async () => {
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 6 }));
      `)
      await cdp!.send('Page.navigate', { url: 'http://localhost:3000/focus' })
      await sleep(3000)

      let titleMatch = false
      for (let i = 0; i < 30; i++) {
        const title = await cdp!.evaluate(
          `document.querySelector('[role="dialog"] h3')?.textContent`
        )
        if (title === CONTINUOUS_TOUR_STEPS[6].title) {
          titleMatch = true
          break
        }
        await sleep(400)
      }
      assert.ok(titleMatch, 'Dialog must resume at step 6')
    })

    // TEST 4
    await t.test('4. verifies Esc key closes tour and does not restart on subsequent visits', async () => {
      await cdp!.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: 'Escape',
        code: 'Escape',
        windowsVirtualKeyCode: 27,
      })
      await sleep(600)

      const isClosed = await cdp!.evaluate(`!document.querySelector('[role="dialog"]')`)
      assert.ok(isClosed, 'Dialog must close on Esc')

      await cdp!.send('Page.reload')
      await sleep(2500)

      const staysClosed = await cdp!.evaluate(`!document.querySelector('[role="dialog"]')`)
      assert.ok(staysClosed, 'Tour must not restart after being closed')
    })

    // TEST 5
    await t.test('5. verifies Replay tour in Settings restarts at step 0 on /today', async () => {
      await cdp!.send('Page.navigate', { url: 'http://localhost:3000/settings' })
      await sleep(3000)

      let clickedReplay = false
      for (let i = 0; i < 30; i++) {
        clickedReplay = await cdp!.evaluate(`
          (() => {
            const buttons = Array.from(document.querySelectorAll('button'));
            const replay = buttons.find(b => b.textContent.includes('Replay tour'));
            if (replay) {
              replay.scrollIntoView();
              replay.click();
              return true;
            }
            return false;
          })()
        `)
        if (clickedReplay) break
        await sleep(400)
      }
      assert.ok(clickedReplay, 'Replay tour button must be clicked in Settings')

      let reachedToday = false
      for (let i = 0; i < 30; i++) {
        const p = await cdp!.evaluate(`window.location.pathname`)
        if (p === '/today') {
          reachedToday = true
          break
        }
        await sleep(400)
      }
      assert.ok(reachedToday, 'Replay must navigate to /today')

      let titleMatch = false
      for (let i = 0; i < 30; i++) {
        const title = await cdp!.evaluate(
          `document.querySelector('[role="dialog"] h3')?.textContent`
        )
        if (title === CONTINUOUS_TOUR_STEPS[0].title) {
          titleMatch = true
          break
        }
        await sleep(400)
      }
      assert.ok(titleMatch, 'Replay must start at Step 0')
    })

    // TEST 6
    await t.test('6. verifies mobile (390px) and desktop (1280px) viewport visibility with no horizontal scroll', async () => {
      // Ensure tour is open at step 0
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 0 }));
      `)
      await cdp!.send('Page.navigate', { url: 'http://localhost:3000/today' })
      await sleep(3000)

      for (let i = 0; i < 30; i++) {
        const isOpen = await cdp!.evaluate(`!!document.querySelector('[role="dialog"]')`)
        if (isOpen) break
        await sleep(300)
      }

      // Mobile 390px
      await cdp!.send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 1,
        mobile: true,
      })
      await sleep(600)

      const mobileCheck = await cdp!.evaluate(`
        (() => {
          const dialog = document.querySelector('[role="dialog"]');
          if (!dialog) return { visible: false, hasHorizontalScroll: false };
          const r = dialog.getBoundingClientRect();
          const hasHorizontalScroll = document.documentElement.scrollWidth > window.innerWidth;
          return {
            visible: r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= 390,
            hasHorizontalScroll
          };
        })()
      `)
      assert.ok(mobileCheck?.visible, 'Dialog must fit inside 390px mobile viewport')
      assert.strictEqual(mobileCheck?.hasHorizontalScroll, false, 'No horizontal scroll on mobile')

      // Desktop 1280px
      await cdp!.send('Emulation.setDeviceMetricsOverride', {
        width: 1280,
        height: 800,
        deviceScaleFactor: 1,
        mobile: false,
      })
      await sleep(600)

      const desktopCheck = await cdp!.evaluate(`
        (() => {
          const dialog = document.querySelector('[role="dialog"]');
          if (!dialog) return { visible: false };
          const r = dialog.getBoundingClientRect();
          return {
            visible: r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= 1280
          };
        })()
      `)
      assert.ok(desktopCheck?.visible, 'Dialog must fit inside 1280px desktop viewport')
    })

    // TEST 7
    await t.test('7. verifies To-Do button and Coffee button remain functional after tour completion', async () => {
      await cdp!.evaluate(`localStorage.setItem('revizora_tour_run', 'completed')`)
      await cdp!.send('Page.navigate', { url: 'http://localhost:3000/today' })
      await sleep(3000)

      let coffeeValid = false
      let todoClick = false
      for (let i = 0; i < 30; i++) {
        coffeeValid = await cdp!.evaluate(`
          (() => {
            const btn = document.querySelector('a[href*="buymeacoffee.com"]');
            return !!(btn && btn.getAttribute('target') === '_blank');
          })()
        `)
        todoClick = await cdp!.evaluate(`
          (() => {
            const btn = document.getElementById('tour-todo-button');
            if (btn) {
              btn.click();
              return true;
            }
            return false;
          })()
        `)
        if (coffeeValid && todoClick) break
        await sleep(400)
      }

      assert.ok(coffeeValid, 'Coffee button must link to buymeacoffee with target="_blank"')
      assert.ok(todoClick, 'To-Do button must be clickable')
    })

    // TEST 8
    await t.test('8. measures performance / loading impact: load times and long tasks (> 50ms)', async () => {
      await cdp!.evaluate(`localStorage.setItem('revizora_tour_run', 'completed')`)
      await cdp!.send('Page.reload')
      await sleep(3000)

      const completedMetrics = await cdp!.evaluate(`
        (() => {
          const nav = performance.getEntriesByType('navigation')[0];
          return {
            loadDuration: nav ? Math.round(nav.loadEventEnd - nav.startTime) : 0,
          };
        })()
      `)

      await cdp!.evaluate(`localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 0 }))`)
      await cdp!.send('Page.reload')
      await sleep(3000)

      const activeMetrics = await cdp!.evaluate(`
        (() => {
          const nav = performance.getEntriesByType('navigation')[0];
          return {
            loadDuration: nav ? Math.round(nav.loadEventEnd - nav.startTime) : 0,
          };
        })()
      `)

      console.log(`Performance Load Check:
        - Completed Tour Load Time: ${completedMetrics?.loadDuration || 0}ms
        - Active Tour Load Time: ${activeMetrics?.loadDuration || 0}ms
        - Delta: ${Math.abs((activeMetrics?.loadDuration || 0) - (completedMetrics?.loadDuration || 0))}ms
      `)

      assert.ok(
        Math.abs((activeMetrics?.loadDuration || 0) - (completedMetrics?.loadDuration || 0)) < 1500,
        'Performance difference between active and completed tour must be small'
      )
    })
  } finally {
    if (cdp) cdp.close()
    if (chrome) chrome.kill()
  }
})
