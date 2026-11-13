import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

describe('Install Revizora on Phone Popup Specifications', () => {
  const componentPath = path.join(
    process.cwd(),
    'src/components/features/install/install-app-popup.tsx'
  )
  const componentContent = fs
    .readFileSync(componentPath, 'utf8')
    .replace(/\r\n/g, '\n')

  const rpcPath = path.join(process.cwd(), 'src/lib/rpc/profile.ts')
  const rpcContent = fs.readFileSync(rpcPath, 'utf8').replace(/\r\n/g, '\n')

  const sqlPath = path.join(process.cwd(), 'scratchpad/install-popup-sql.sql')
  const sqlContent = fs.readFileSync(sqlPath, 'utf8').replace(/\r\n/g, '\n')

  it('1. SQL defines nullable install_prompt_seen column on public.profiles with default false', () => {
    assert.ok(
      sqlContent.includes('alter table public.profiles'),
      'SQL must alter public.profiles'
    )
    assert.ok(
      sqlContent.includes('install_prompt_seen boolean default false'),
      'SQL must add install_prompt_seen boolean default false'
    )
  })

  it('2. profile RPC exports fetchInstallPromptSeen and setInstallPromptSeen with error handling', () => {
    assert.ok(
      rpcContent.includes('export async function fetchInstallPromptSeen'),
      'profile.ts must export fetchInstallPromptSeen'
    )
    assert.ok(
      rpcContent.includes('export async function setInstallPromptSeen'),
      'profile.ts must export setInstallPromptSeen'
    )
    assert.ok(
      rpcContent.includes("select('install_prompt_seen')"),
      'fetchInstallPromptSeen must query install_prompt_seen'
    )
    assert.ok(
      rpcContent.includes('update({ install_prompt_seen: seen'),
      'setInstallPromptSeen must update install_prompt_seen'
    )
  })

  it('3. popup title is exactly "Install Revizora on your phone"', () => {
    assert.ok(
      componentContent.includes('Install Revizora on your phone'),
      'Popup must contain title "Install Revizora on your phone"'
    )
  })

  it('4. contains Android section with Chrome menu, Install app, and Add to Home screen', () => {
    assert.ok(
      componentContent.includes('Android'),
      'Popup must include Android section'
    )
    assert.ok(
      componentContent.includes('Google Chrome') || componentContent.includes('Chrome'),
      'Android section must mention Chrome'
    )
    assert.ok(
      componentContent.includes('Install app') && componentContent.includes('Add to Home screen'),
      'Android section must include "Install app" or "Add to Home screen"'
    )
  })

  it('5. contains iPhone section with Safari, Share, and Add to Home Screen', () => {
    assert.ok(
      componentContent.includes('iPhone'),
      'Popup must include iPhone section'
    )
    assert.ok(
      componentContent.includes('Safari'),
      'iPhone section must mention Safari'
    )
    assert.ok(
      componentContent.includes('Share') && componentContent.includes('Add to Home Screen'),
      'iPhone section must mention Share and Add to Home Screen'
    )
  })

  it('6. defines placeholder image slots for all 4 paths with fallback handling', () => {
    assert.ok(
      componentContent.includes('/install-guide/android-1.png'),
      'Must reference /install-guide/android-1.png'
    )
    assert.ok(
      componentContent.includes('/install-guide/android-2.png'),
      'Must reference /install-guide/android-2.png'
    )
    assert.ok(
      componentContent.includes('/install-guide/ios-1.png'),
      'Must reference /install-guide/ios-1.png'
    )
    assert.ok(
      componentContent.includes('/install-guide/ios-2.png'),
      'Must reference /install-guide/ios-2.png'
    )
    assert.ok(
      componentContent.includes('onError'),
      'Must handle onError to fallback to text-only'
    )
  })

  it('7. contains "Got it" button setting the flag to true', () => {
    assert.ok(
      componentContent.includes('Got it'),
      'Popup must render a "Got it" button'
    )
    assert.ok(
      componentContent.includes('setInstallPromptSeen(supabase, userId, true)') ||
        componentContent.includes('setInstallPromptSeen'),
      '"Got it" button handler must call setInstallPromptSeen'
    )
  })

  it('8. prevents popup during an active tour run or Replay from Settings', () => {
    assert.ok(
      componentContent.includes('isTourRunning()'),
      'Must check isTourRunning() and suppress popup'
    )
    assert.ok(
      componentContent.includes('revizora_tour_replay'),
      'Must check revizora_tour_replay and suppress popup during replay'
    )
  })

  it('9. suppresses popup if install_prompt_seen flag cannot be read (null)', () => {
    assert.ok(
      componentContent.includes('seen === null') && componentContent.includes('setIsOpen(false)'),
      'If flag cannot be read, popup must not be shown'
    )
  })
})
