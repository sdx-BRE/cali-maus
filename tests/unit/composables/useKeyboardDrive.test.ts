import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { effectScope, ref } from 'vue'
import { DIRECTION } from '@/ble/mouse-protocol'
import { useKeyboardDrive } from '@/composables/useKeyboardDrive'

const scopes: ReturnType<typeof effectScope>[] = []

function setup(diagonals = true) {
  const diagonalsRef = ref(diagonals)
  const scope = effectScope()
  scopes.push(scope)
  const drive = scope.run(() => useKeyboardDrive({ diagonals: () => diagonalsRef.value }))!
  return { drive, diagonalsRef, scope }
}

function press(key: string, options: KeyboardEventInit = {}, target: EventTarget = globalThis.window): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...options }))
}

function release(key: string, target: EventTarget = globalThis.window): void {
  target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
}

describe('useKeyboardDrive', () => {
  beforeEach(() => {
    globalThis.document.body.innerHTML = ''
  })

  afterEach(() => {
    for (const scope of scopes.splice(0))
      scope.stop()
  })

  it.each([
    ['ArrowUp', DIRECTION.forward],
    ['w', DIRECTION.forward],
    ['W', DIRECTION.forward],
    ['ArrowDown', DIRECTION.back],
    ['s', DIRECTION.back],
    ['ArrowLeft', DIRECTION.left],
    ['a', DIRECTION.left],
    ['ArrowRight', DIRECTION.right],
    ['d', DIRECTION.right],
  ])('drives in the direction of %s while held', (key, bits) => {
    const { drive } = setup()
    press(key)
    expect(drive.direction.value).toBe(bits)
    release(key)
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('ignores unrelated keys', () => {
    const { drive } = setup()
    press('x')
    press('Enter')
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('combines two held keys into a diagonal', () => {
    const { drive } = setup(true)
    press('ArrowUp')
    press('ArrowLeft')
    expect(drive.direction.value).toBe(DIRECTION.forwardLeft)
  })

  it('keeps the other key when one of two is released', () => {
    const { drive } = setup(true)
    press('w')
    press('d')
    release('w')
    expect(drive.direction.value).toBe(DIRECTION.right)
  })

  it('cancels opposite keys held together', () => {
    const { drive } = setup(true)
    press('w')
    press('s')
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('drives only the latest basic key when diagonals are off', () => {
    const { drive, diagonalsRef } = setup(false)
    press('ArrowUp')
    press('ArrowLeft')
    expect(drive.direction.value).toBe(DIRECTION.left)
    diagonalsRef.value = true
    expect(drive.direction.value).toBe(DIRECTION.forwardLeft)
  })

  it('ignores auto-repeat keydown events', () => {
    const { drive } = setup()
    press('ArrowUp', { repeat: true })
    expect(drive.direction.value).toBe(DIRECTION.stop)
    press('ArrowUp')
    press('ArrowUp', { repeat: true })
    expect(drive.direction.value).toBe(DIRECTION.forward)
  })

  it.each(['input', 'textarea'])('ignores keys while focus is in a %s', (tag) => {
    const field = globalThis.document.createElement(tag)
    globalThis.document.body.append(field)
    const { drive } = setup()
    press('w', {}, field)
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('still releases a key that was held before focus moved into a text field', () => {
    const field = globalThis.document.createElement('input')
    globalThis.document.body.append(field)
    const { drive } = setup()
    press('w')
    release('w', field)
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('ignores keys inside a contenteditable element', () => {
    const editable = globalThis.document.createElement('div')
    editable.setAttribute('contenteditable', 'true')
    globalThis.document.body.append(editable)
    const { drive } = setup()
    press('d', {}, editable)
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('clears held keys on window blur', () => {
    const { drive } = setup()
    press('ArrowUp')
    press('ArrowRight')
    globalThis.dispatchEvent(new Event('blur'))
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('removes its listeners when the scope stops', () => {
    const { drive, scope } = setup()
    scope.stop()
    press('ArrowUp')
    globalThis.dispatchEvent(new Event('blur'))
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })
})
