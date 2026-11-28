import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { DIRECTION } from '@/ble/mouse-protocol'
import { useKeyboardDrive } from '@/composables/useKeyboardDrive'

const scopes: ReturnType<typeof effectScope>[] = []

function setup() {
  const scope = effectScope()
  scopes.push(scope)
  const drive = scope.run(() => useKeyboardDrive())!
  return { drive, scope }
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

  it('drives only the most recently pressed of two held keys', () => {
    const { drive } = setup()
    press('ArrowUp')
    press('ArrowLeft')
    expect(drive.direction.value).toBe(DIRECTION.left)
  })

  it('drives the newest key in the other order too', () => {
    const { drive } = setup()
    press('ArrowLeft')
    press('ArrowUp')
    expect(drive.direction.value).toBe(DIRECTION.forward)
  })

  it('falls back to the older key when the newest is released', () => {
    const { drive } = setup()
    press('w')
    press('d')
    release('d')
    expect(drive.direction.value).toBe(DIRECTION.forward)
  })

  it('keeps the other key when the older of two is released', () => {
    const { drive } = setup()
    press('w')
    press('d')
    release('w')
    expect(drive.direction.value).toBe(DIRECTION.right)
  })

  it('drives the newest of two opposite keys', () => {
    const { drive } = setup()
    press('w')
    press('s')
    expect(drive.direction.value).toBe(DIRECTION.back)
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

  it('ignores arrow keys while focus is on a native range input', () => {
    const slider = globalThis.document.createElement('input')
    slider.type = 'range'
    globalThis.document.body.append(slider)
    const { drive } = setup()
    press('ArrowUp', {}, slider)
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('ignores arrow keys while focus is on a role="slider" element', () => {
    const slider = globalThis.document.createElement('span')
    slider.setAttribute('role', 'slider')
    slider.tabIndex = 0
    globalThis.document.body.append(slider)
    const { drive } = setup()
    press('ArrowLeft', {}, slider)
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it.each(['radio', 'option', 'combobox', 'switch'])('ignores arrow keys while focus is on a role="%s" element', (role) => {
    const widget = globalThis.document.createElement('button')
    widget.setAttribute('role', role)
    globalThis.document.body.append(widget)
    const { drive } = setup()
    press('ArrowLeft', {}, widget)
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('ignores arrow keys inside a role="dialog" element', () => {
    const dialog = globalThis.document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    const inner = globalThis.document.createElement('button')
    dialog.append(inner)
    globalThis.document.body.append(dialog)
    const { drive } = setup()
    press('ArrowLeft', {}, inner)
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('ignores arrow keys while focus is on a native select', () => {
    const select = globalThis.document.createElement('select')
    globalThis.document.body.append(select)
    const { drive } = setup()
    press('ArrowDown', {}, select)
    expect(drive.direction.value).toBe(DIRECTION.stop)
  })

  it('still drives with arrow keys while focus is on a plain button', () => {
    const button = globalThis.document.createElement('button')
    globalThis.document.body.append(button)
    const { drive } = setup()
    press('ArrowLeft', {}, button)
    expect(drive.direction.value).toBe(DIRECTION.left)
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
