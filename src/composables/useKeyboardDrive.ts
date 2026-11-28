import type { Option } from '@cat-racer/shared'
import type { Ref } from 'vue'
import type { HeldDirection } from '@/controller/direction'
import { none, some } from '@cat-racer/shared'
import { computed, onScopeDispose, ref } from 'vue'
import { pressDirection, releaseDirection, resolveDirection } from '@/controller/direction'

export interface KeyboardDriveInput {
  // Whether diagonals drive; read on every change, so it may be a ref getter.
  diagonals: () => boolean
}

export interface KeyboardDrive {
  // Direction bits of the held keys (0 = nothing held); feed it to useDriveLoop.
  direction: Readonly<Ref<number>>
}

function directionForKey(key: string): Option<HeldDirection> {
  switch (key.length === 1 ? key.toLowerCase() : key) {
    case 'ArrowUp':
    case 'w':
      return some('forward')
    case 'ArrowDown':
    case 's':
      return some('back')
    case 'ArrowLeft':
    case 'a':
      return some('left')
    case 'ArrowRight':
    case 'd':
      return some('right')
    default:
      return none()
  }
}

// Keys typed into a text field must not drive the cat.
function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof globalThis.HTMLElement))
    return false
  return target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
}

// Tracks held arrow and WASD keys on the window and resolves them to direction bits.
// Call it inside a component setup or an effect scope: leaving that scope removes the listeners.
export function useKeyboardDrive(input: KeyboardDriveInput): KeyboardDrive {
  const held = ref<readonly HeldDirection[]>([])
  const direction = computed(() => resolveDirection(held.value, input.diagonals()))

  function onKeyDown(event: KeyboardEvent): void {
    if (event.repeat || isTextEntry(event.target))
      return
    const key = directionForKey(event.key)
    if (key.exist)
      held.value = pressDirection(held.value, key.value)
  }

  // Released keys always count, even when focus moved into a text field while they were held.
  function onKeyUp(event: KeyboardEvent): void {
    const key = directionForKey(event.key)
    if (key.exist)
      held.value = releaseDirection(held.value, key.value)
  }

  function onBlur(): void {
    held.value = []
  }

  globalThis.addEventListener('keydown', onKeyDown)
  globalThis.addEventListener('keyup', onKeyUp)
  globalThis.addEventListener('blur', onBlur)

  onScopeDispose(() => {
    globalThis.removeEventListener('keydown', onKeyDown)
    globalThis.removeEventListener('keyup', onKeyUp)
    globalThis.removeEventListener('blur', onBlur)
  })

  return { direction }
}
