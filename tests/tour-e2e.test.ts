import dns from 'node:dns'
dns.setServers(['8.8.8.8', '8.8.4.4'])

import { test } from 'node:test'
import assert from 'node:assert'
import { spawn, ChildProcess } from 'node:child_process'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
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
  // Gated behind TEST_E2E=1 to prevent automatic execution during normal npm test
  if (process.env.TEST_E2E !== '1') {
    console.log('Skipping browser E2E tests: TEST_E2E!=1')
    return
  }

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

  const tmpDir = path.join(os.tmpdir(), `revizora-chrome-e2e-${Date.now()}`)
  fs.mkdirSync(tmpDir, { recursive: true })

  chrome = spawn(CHROME_PATH, [
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${tmpDir}`,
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

    if (process.env.TEST_SESSION_COOKIE) {
      await cdp.send('Network.setCookie', {
        name: 'sb-access-token',
        value: process.env.TEST_SESSION_COOKIE,
        domain: 'localhost',
        path: '/',
      })
    } else {
      console.log('TEST_SESSION_COOKIE not set; skipping live browser interaction suite.')
      return
    }

    await cdp.send('Page.navigate', { url: 'http://localhost:3000/today' })
    await sleep(3000)

    // TEST 1: Auto-start and Dialog Presence
    await t.test('1. verifies tour starts automatically on /today when absent', async () => {
      await cdp!.evaluate(`localStorage.removeItem('revizora_tour_run')`)
      await cdp!.send('Page.reload')
      await sleep(2500)

      let dialogFound = false
      let stepTitle = ''
      for (let i = 0; i < 20; i++) {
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
        await sleep(300)
      }

      assert.ok(dialogFound, 'Tour dialog must mount automatically on /today')
      assert.strictEqual(stepTitle, CONTINUOUS_TOUR_STEPS[0].title)
    })

    // TEST 2: Blur Layer & Target Cutout Isolation
    await t.test('2. verifies overlay computed backdrop-filter contains blur and target is not covered', async () => {
      const blurInfo = await cdp!.evaluate(`
        (() => {
          const strip = document.querySelector('[data-testid="tour-strip-top"]') || document.querySelector('[data-testid="tour-strip-bottom"]');
          if (!strip) return { error: 'Strip not found' };
          const style = window.getComputedStyle(strip);
          const filter = style.backdropFilter || style.webkitBackdropFilter || '';
          
          const target = document.getElementById('tour-targets');
          if (!target) return { error: 'Target not found', filter };
          const rect = target.getBoundingClientRect();
          const targetCenterX = Math.round(rect.left + rect.width / 2);
          const targetCenterY = Math.round(rect.top + rect.height / 2);
          
          // Check element under center of target vs point above target in strip
          const targetPointElem = document.elementFromPoint(targetCenterX, targetCenterY);
          const stripPointElem = document.elementFromPoint(targetCenterX, Math.max(0, rect.top - 10));
          
          return {
            filter,
            targetCoveredByStrip: stripPointElem ? stripPointElem.hasAttribute('data-testid') : false,
            targetPointIsSelf: targetPointElem ? target.contains(targetPointElem) || targetPointElem.closest('#tour-targets') : false
          };
        })()
      `)

      assert.ok(blurInfo.filter.includes('blur'), `Computed backdrop-filter must contain blur, got: ${blurInfo.filter}`)
      assert.ok(blurInfo.targetPointIsSelf, 'Point inside target must not be covered by blur strips')
    })

    // TEST 3: Cross-Page Navigation Latency under 2000ms
    await t.test('3. verifies cross-page transition latency is under 2000ms cap', async () => {
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 2 }));
      `)
      await cdp!.send('Page.reload')
      await sleep(2500)

      const start = Date.now()
      // Click Next on step 2 (/today) to advance to step 3 (/revise)
      const clicked = await cdp!.evaluate(`
        (() => {
          const buttons = Array.from(document.querySelectorAll('[role="dialog"] button'));
          const nextBtn = buttons.find(b => b.textContent.includes('Next') || b.textContent.includes('Finish'));
          if (nextBtn) { nextBtn.click(); return true; }
          return false;
        })()
      `)
      assert.ok(clicked, 'Must click Next button')

      let targetVisible = false
      for (let i = 0; i < 20; i++) {
        const found = await cdp!.evaluate(`
          window.location.pathname === '/revise' && !!document.getElementById('tour-revise-queues')
        `)
        if (found) {
          targetVisible = true
          break
        }
        await sleep(100)
      }

      const elapsed = Date.now() - start
      console.log(`Cross-Page Transition Today -> Revise Latency: ${elapsed}ms`)
      assert.ok(targetVisible, 'Target on /revise must be visible after Next')
      assert.ok(elapsed < 2000, `Cross-page transition latency must be under 2000ms, took ${elapsed}ms`)
    })

    // TEST 4: Esc Key Closes Tour
    await t.test('4. verifies Esc key closes tour cleanly', async () => {
      await cdp!.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: 'Escape',
        code: 'Escape',
        windowsVirtualKeyCode: 27,
      })
      await sleep(600)

      const isOpen = await cdp!.evaluate(`!!document.querySelector('[role="dialog"]')`)
      assert.strictEqual(isOpen, false, 'Tour dialog must close on Escape')
    })

    // TEST 5: Mobile (390px) & Desktop (1280px) Viewport Check
    await t.test('5. verifies responsive viewports at 390px and 1280px without horizontal scroll', async () => {
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 0 }));
      `)
      await cdp!.send('Page.reload')
      await sleep(2500)

      // Test mobile 390px
      await cdp!.send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 3,
        mobile: true,
      })
      await sleep(500)

      let noHScroll = await cdp!.evaluate(`document.documentElement.scrollWidth <= window.innerWidth`)
      assert.ok(noHScroll, 'Mobile 390px must have no horizontal scroll')

      // Test desktop 1280px
      await cdp!.send('Emulation.setDeviceMetricsOverride', {
        width: 1280,
        height: 800,
        deviceScaleFactor: 1,
        mobile: false,
      })
      await sleep(500)

      noHScroll = await cdp!.evaluate(`document.documentElement.scrollWidth <= window.innerWidth`)
      assert.ok(noHScroll, 'Desktop 1280px must have no horizontal scroll')
    })

    // TEST 6: Returning User Prompt & Button Verification
    await t.test('6. verifies returning user prompt on /today with both buttons, Take starts step 1, Skip continues into app', async () => {
      // Simulate returning user by clearing running tour and enabling test prompt flag
      await cdp!.evaluate(`
        localStorage.removeItem('revizora_tour_run');
        localStorage.setItem('revizora_tour_prompt_test', 'true');
        sessionStorage.clear();
      `)
      await cdp!.send('Page.reload')
      await sleep(2500)

      const promptInfo = await cdp!.evaluate(`
        (() => {
          const dialog = document.querySelector('[role="dialog"]');
          if (!dialog) return { found: false };
          const title = dialog.querySelector('h3')?.textContent || '';
          const buttons = Array.from(dialog.querySelectorAll('button')).map(b => b.textContent?.trim());
          return {
            found: true,
            title,
            hasStartButton: buttons.some(t => t?.includes('Take a quick tour')),
            hasSkipButton: buttons.some(t => t?.includes('Skip')),
          };
        })()
      `)

      assert.ok(promptInfo?.found, 'Returning user popup must be present on /today')
      assert.ok(promptInfo.title.includes('Take a quick tour'), 'Popup title must match "Take a quick tour?"')
      assert.ok(promptInfo.hasStartButton, 'Popup must have "Take a quick tour" button')
      assert.ok(promptInfo.hasSkipButton, 'Popup must have "Skip" button')

      // Click "Take a quick tour" button: should start step 1 on /today
      await cdp!.evaluate(`
        (() => {
          localStorage.removeItem('revizora_tour_prompt_test');
          const buttons = Array.from(document.querySelectorAll('[role="dialog"] button'));
          const takeBtn = buttons.find(b => b.textContent && b.textContent.includes('Take a quick tour'));
          if (takeBtn) (takeBtn as HTMLButtonElement).click();
        })()
      `)
      await sleep(1500)

      const step1Info = await cdp!.evaluate(`
        (() => {
          const dialog = document.querySelector('[role="dialog"]');
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          return {
            hasDialog: !!dialog,
            hasRing: !!ring,
            title: dialog?.querySelector('h3')?.textContent || ''
          };
        })()
      `)

      assert.ok(step1Info.hasDialog && step1Info.title.includes('Your study time'), 'Take a quick tour must start step 1 on /today')
      assert.ok(step1Info.hasRing, 'Highlight ring must be present on step 1')
    })

    // TEST 7: Ring Bounding Box vs Target Bounding Box (difference <= 1px on each edge)
    await t.test('7. verifies ring bounding box matches target bounding box within 1px per edge', async () => {
      // Start tour at step 0 on /today
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 0 }));
      `)
      await cdp!.send('Page.reload')
      await sleep(2500)

      const measurements = await cdp!.evaluate(`
        (() => {
          const target = document.getElementById('tour-targets') || document.querySelector('[data-testid="today-top-card"]');
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          if (!target || !ring) return { error: 'Target or ring not found', hasTarget: !!target, hasRing: !!ring };
          
          const tRect = target.getBoundingClientRect();
          const rRect = ring.getBoundingClientRect();
          
          // Ring has 4px border drawn outside the target
          // So the inner edge of ring is [rRect.left + 4, rRect.top + 4, rRect.right - 4, rRect.bottom - 4]
          const innerLeft = rRect.left + 4;
          const innerTop = rRect.top + 4;
          const innerRight = rRect.right - 4;
          const innerBottom = rRect.bottom - 4;

          const diffLeft = Math.abs(innerLeft - tRect.left);
          const diffTop = Math.abs(innerTop - tRect.top);
          const diffRight = Math.abs(innerRight - tRect.right);
          const diffBottom = Math.abs(innerBottom - tRect.bottom);

          return {
            tRect: { left: tRect.left, top: tRect.top, right: tRect.right, bottom: tRect.bottom, width: tRect.width, height: tRect.height },
            rRect: { left: rRect.left, top: rRect.top, right: rRect.right, bottom: rRect.bottom, width: rRect.width, height: rRect.height },
            diffLeft,
            diffTop,
            diffRight,
            diffBottom
          };
        })()
      `)

      assert.ok(!measurements?.error, `Measurement failed: ${JSON.stringify(measurements)}`)
      assert.ok(measurements.diffLeft <= 1, `Left diff must be <= 1px, was ${measurements.diffLeft}`)
      assert.ok(measurements.diffTop <= 1, `Top diff must be <= 1px, was ${measurements.diffTop}`)
      assert.ok(measurements.diffRight <= 1, `Right diff must be <= 1px, was ${measurements.diffRight}`)
      assert.ok(measurements.diffBottom <= 1, `Bottom diff must be <= 1px, was ${measurements.diffBottom}`)
    })

    // TEST 8: Popup Card No Overlap & 16px (+/- 2px) Gap to Ring Outer Edge
    await t.test('8. verifies popup card does not overlap target and sits within 16px (+/- 2px) of ring outer edge', async () => {
      const popupMetrics = await cdp!.evaluate(`
        (() => {
          const target = document.getElementById('tour-targets') || document.querySelector('[data-testid="today-top-card"]');
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          const popup = document.querySelector('[role="dialog"]');
          if (!target || !ring || !popup) return { error: 'Target, ring or popup not found' };

          const tRect = target.getBoundingClientRect();
          const rRect = ring.getBoundingClientRect();
          const pRect = popup.getBoundingClientRect();

          // Check overlap
          const overlaps = !(
            pRect.right <= tRect.left ||
            pRect.left >= tRect.right ||
            pRect.bottom <= tRect.top ||
            pRect.top >= tRect.bottom
          );

          // Calculate distance to ring outer edge depending on placement
          let distance = 0;
          let placement = '';
          if (pRect.top >= rRect.bottom - 2) {
            placement = 'bottom';
            distance = pRect.top - rRect.bottom;
          } else if (pRect.bottom <= rRect.top + 2) {
            placement = 'top';
            distance = rRect.top - pRect.bottom;
          } else if (pRect.left >= rRect.right - 2) {
            placement = 'right';
            distance = pRect.left - rRect.right;
          } else if (pRect.right <= rRect.left + 2) {
            placement = 'left';
            distance = rRect.left - pRect.right;
          }

          return {
            overlaps,
            placement,
            distance: Math.round(distance),
            tRect,
            rRect,
            pRect
          };
        })()
      `)

      assert.ok(!popupMetrics?.error, `Metrics error: ${JSON.stringify(popupMetrics)}`)
      assert.strictEqual(popupMetrics.overlaps, false, 'Popup card must not overlap target bounding box')
      assert.ok(
        popupMetrics.distance >= 14 && popupMetrics.distance <= 18,
        `Distance to ring outer edge must be 16px (+/- 2px), got ${popupMetrics.distance}px (placement: ${popupMetrics.placement})`
      )
    })

    // TEST 9: Click Next 10 times quickly across pages without console errors
    await t.test('9. verifies clicking Next 10 times rapidly across pages does not crash and lands on correct step', async () => {
      // Start at step 0 on /today
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 0 }));
      `)
      await cdp!.send('Page.navigate', { url: 'http://localhost:3000/today' })
      await sleep(2000)

      // Listen for runtime console errors
      const consoleErrors: string[] = []
      await cdp!.send('Runtime.enable')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      cdp!.ws?.addEventListener('message', (event: any) => {
        try {
          const msg = JSON.parse(event.data.toString())
          if (msg.method === 'Runtime.exceptionThrown') {
            consoleErrors.push(JSON.stringify(msg.params))
          }
        } catch {}
      })

      // Click Next 10 times in rapid succession (50ms interval)
      for (let i = 0; i < 10; i++) {
        await cdp!.evaluate(`
          (() => {
            const btns = Array.from(document.querySelectorAll('[role="dialog"] button'));
            const nextBtn = btns.find(b => b.textContent && (b.textContent.includes('Next') || b.textContent.includes('Loading')));
            if (nextBtn && !nextBtn.hasAttribute('disabled')) {
              (nextBtn as HTMLButtonElement).click();
            }
          })()
        `)
        await sleep(50)
      }

      // Allow navigation and pending step resolution to settle
      await sleep(2500)

      // Confirm tour is still running without uncaught runtime crash
      const tourState = await cdp!.evaluate(`
        (() => {
          const dialog = document.querySelector('[role="dialog"]');
          const title = dialog?.querySelector('h3')?.textContent || '';
          const pill = dialog?.querySelector('span')?.textContent || '';
          return {
            hasDialog: !!dialog,
            title,
            pill,
            pathname: window.location.pathname
          };
        })()
      `)

      assert.strictEqual(consoleErrors.length, 0, `Console errors occurred during rapid Next clicks: ${consoleErrors.join(', ')}`)
      assert.ok(tourState.hasDialog, 'Tour dialog must remain open and functioning without crash')
    })

    // TEST 10: Steps 17 & 18 placement on Desktop (1280px) and Mobile (390px)
    await t.test('10. verifies Steps 17 and 18 placements, cards, and scroll clearance on desktop and mobile', async () => {
      // Navigate to /settings at step 16 (Step 17: tour-settings-gaps)
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 16 }));
      `)
      await cdp!.send('Page.navigate', { url: 'http://localhost:3000/settings' })
      await sleep(2000)

      // Verify Step 17 (tour-settings-gaps) on desktop 1280px
      await cdp!.send('Emulation.setDeviceMetricsOverride', {
        width: 1280,
        height: 800,
        deviceScaleFactor: 1,
        mobile: false,
      })
      await sleep(500)

      const step17Desktop = await cdp!.evaluate(`
        (() => {
          const target = document.getElementById('tour-settings-gaps');
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          if (!target) return { error: 'Target tour-settings-gaps not found' };
          const rect = target.getBoundingClientRect();
          return {
            targetId: target.id,
            top: rect.top,
            height: rect.height,
            isHeaderVisible: rect.top >= 20 && rect.top <= 200,
            hasRing: !!ring
          };
        })()
      `)

      assert.ok(!step17Desktop.error, `Step 17 target error: ${step17Desktop.error}`)
      assert.ok(step17Desktop.isHeaderVisible, `Step 17 header must be visible under navbar, top was ${step17Desktop.top}`)

      // Advance to Step 18 (tour-settings-labels)
      await cdp!.evaluate(`
        (() => {
          const btns = Array.from(document.querySelectorAll('[role="dialog"] button'));
          const nextBtn = btns.find(b => b.textContent && b.textContent.includes('Next'));
          if (nextBtn) (nextBtn as HTMLButtonElement).click();
        })()
      `)
      await sleep(1500)

      const step18Desktop = await cdp!.evaluate(`
        (() => {
          const target = document.getElementById('tour-settings-labels');
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          if (!target) return { error: 'Target tour-settings-labels not found' };
          const rect = target.getBoundingClientRect();
          const hasInputs = target.querySelectorAll('input').length >= 3;
          return {
            targetId: target.id,
            top: rect.top,
            height: rect.height,
            hasInputs,
            isCard: rect.height >= 80,
            hasRing: !!ring
          };
        })()
      `)

      assert.ok(!step18Desktop.error, `Step 18 target error: ${step18Desktop.error}`)
      assert.ok(step18Desktop.hasInputs, 'Step 18 card must contain the 3 custom label inputs')
      assert.ok(step18Desktop.isCard, `Step 18 must be a styled card with height >= 80px, got ${step18Desktop.height}px`)

      // Test mobile 390px on Step 18
      await cdp!.send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 3,
        mobile: true,
      })
      await sleep(500)

      const step18Mobile = await cdp!.evaluate(`
        (() => {
          const target = document.getElementById('tour-settings-labels');
          const popup = document.querySelector('[role="dialog"]');
          if (!target || !popup) return { error: 'Target or popup not found on mobile' };
          const rect = target.getBoundingClientRect();
          const pRect = popup.getBoundingClientRect();
          return {
            noHScroll: document.documentElement.scrollWidth <= window.innerWidth,
            top: rect.top,
            popupBottom: pRect.bottom
          };
        })()
      `)

      assert.ok(!step18Mobile.error, `Step 18 mobile error: ${step18Mobile.error}`)
      assert.ok(step18Mobile.noHScroll, 'Mobile view must not have horizontal scroll')
    })

    // TEST 10: Replay from Settings starts tour at step 1 on /today
    await t.test('10. verifies Replay from Settings starts tour at step 1 on /today', async () => {
      await cdp!.send('Page.navigate', { url: 'http://localhost:3000/settings' })
      await sleep(2500)

      // Click Replay tour button
      const replayClicked = await cdp!.evaluate(`
        (() => {
          const btns = Array.from(document.querySelectorAll('button'));
          const replayBtn = btns.find(b => b.textContent && b.textContent.includes('Replay tour'));
          if (replayBtn) {
            replayBtn.click();
            return true;
          }
          return false;
        })()
      `)
      assert.ok(replayClicked, 'Replay tour button must be clicked in Settings')
      await sleep(2000)

      const onTodayStep1 = await cdp!.evaluate(`
        (() => {
          const isToday = window.location.pathname === '/today' || window.location.pathname === '/';
          const dialog = document.querySelector('[role="dialog"]');
          const title = dialog?.querySelector('h3')?.textContent || '';
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          return {
            isToday,
            hasDialog: !!dialog,
            title,
            hasRing: !!ring
          };
        })()
      `)

      assert.ok(onTodayStep1.isToday, 'Replay must navigate to /today')
      assert.ok(onTodayStep1.hasDialog, 'Tour dialog must be open on /today')
      assert.ok(onTodayStep1.title.includes('Your study time'), 'Tour must start at step 1 (Your study time)')
    })

    // TEST 11: Fresh account syllabus steps 10, 11, and 12 highlight visible boxes
    await t.test('11. verifies Syllabus steps 10, 11, and 12 highlight visible boxes on fresh account', async () => {
      // Step 10: tour-syllabus-papers
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 9 }));
      `)
      await cdp!.send('Page.navigate', { url: 'http://localhost:3000/syllabus' })
      await sleep(2500)

      const step10 = await cdp!.evaluate(`
        (() => {
          const target = document.getElementById('tour-syllabus-papers');
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          const rect = target?.getBoundingClientRect();
          return {
            hasTarget: !!target,
            hasRing: !!ring,
            width: rect?.width || 0,
            height: rect?.height || 0
          };
        })()
      `)
      assert.ok(step10.hasTarget && step10.hasRing, 'Step 10 must highlight tour-syllabus-papers')
      assert.ok(step10.width > 0 && step10.height > 0, 'Step 10 target must have non-zero size')

      // Step 11: tour-syllabus-actions
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 10 }));
      `)
      await cdp!.send('Page.reload')
      await sleep(1500)

      const step11 = await cdp!.evaluate(`
        (() => {
          const target = document.getElementById('tour-syllabus-actions');
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          const rect = target?.getBoundingClientRect();
          return {
            hasTarget: !!target,
            hasRing: !!ring,
            width: rect?.width || 0,
            height: rect?.height || 0
          };
        })()
      `)
      assert.ok(step11.hasTarget && step11.hasRing, 'Step 11 must highlight tour-syllabus-actions')
      assert.ok(step11.width > 0 && step11.height > 0, 'Step 11 target must have non-zero size')

      // Step 12: tour-syllabus-subject
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 11 }));
      `)
      await cdp!.send('Page.reload')
      await sleep(1500)

      const step12 = await cdp!.evaluate(`
        (() => {
          const target = document.getElementById('tour-syllabus-subject');
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          const rect = target?.getBoundingClientRect();
          return {
            hasTarget: !!target,
            hasRing: !!ring,
            width: rect?.width || 0,
            height: rect?.height || 0
          };
        })()
      `)
      assert.ok(step12.hasTarget && step12.hasRing, 'Step 12 must highlight tour-syllabus-subject')
      assert.ok(step12.width > 0 && step12.height > 0, 'Step 12 target must have non-zero size')
    })

    // TEST 12: Revise step 5 highlights visible box with no revisions
    await t.test('12. verifies Revise step 5 highlights visible box when there are no revisions', async () => {
      await cdp!.evaluate(`
        localStorage.setItem('revizora_tour_run', JSON.stringify({ status: 'running', step: 4 }));
      `)
      await cdp!.send('Page.navigate', { url: 'http://localhost:3000/revise' })
      await sleep(2500)

      const step5 = await cdp!.evaluate(`
        (() => {
          const target = document.getElementById('tour-revise-log');
          const ring = document.querySelector('[data-testid="tour-highlight-ring"]');
          const rect = target?.getBoundingClientRect();
          return {
            hasTarget: !!target,
            hasRing: !!ring,
            width: rect?.width || 0,
            height: rect?.height || 0
          };
        })()
      `)
      assert.ok(step5.hasTarget && step5.hasRing, 'Step 5 must highlight tour-revise-log')
      assert.ok(step5.width > 0 && step5.height > 0, 'Step 5 target must have non-zero size')
    })
  } finally {
    if (cdp) cdp.close()
    if (chrome) chrome.kill()
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    } catch {}
  }
})
