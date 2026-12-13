import { useEffect, useRef } from 'react'

// Keyboard shortcuts are written as short text like 'Mod+Shift+Z', so that
// the same text both decides which key press runs the shortcut and is shown
// to you in the shortcuts list. Writing it once means the list can never
// disagree with what the keys really do.
//
// The parts, joined by '+':
// - 'Mod' is Ctrl on Windows and Linux, and ⌘ Cmd on a Mac.
// - 'Shift' and 'Alt' are those keys (Alt is ⌥ Option on a Mac).
// - The last part is the key itself: a letter like 'D', a digit, a name like
//   'Delete', or one of the special names in `keyMatches` below.

export type Shortcut = {
  // One or more ways to press it, e.g. ['Mod+Shift+Z', 'Mod+Y'].
  keys: string[]
  // What it does, shown in the shortcuts list.
  label: string
  // Which heading it appears under in the shortcuts list.
  group: string
  run: (e: KeyboardEvent) => void
  // Set to false to switch a shortcut off for now (for example, when its
  // part of the app isn't on screen). Left out means "on".
  enabled?: boolean
  // Holding a key down makes the browser repeat it. Only shortcuts that set
  // this (like nudging with the arrows) react to the repeats.
  repeat?: boolean
  // Most shortcuts are switched off while you type in a text box, so typing
  // a "T" doesn't add a text element. Set this to also run while typing.
  whileTyping?: boolean
}

export const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

// Listens for key presses on the whole page and runs the first shortcut that
// matches. `shortcuts` can be a fresh list on every render: we keep the
// newest one in a ref, so the listener is only added once.
export function useShortcuts(shortcuts: Shortcut[]) {
  const latest = useRef(shortcuts)
  useEffect(() => {
    latest.current = shortcuts
  })

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // Keys pressed inside a pop-up (like the shortcuts list) belong to it.
      if (e.target instanceof Element && e.target.closest('dialog')) return
      const typing = isTyping(e.target)
      for (const shortcut of latest.current) {
        if (shortcut.enabled === false) continue
        if (typing && !shortcut.whileTyping) continue
        if (e.repeat && !shortcut.repeat) continue
        if (shortcut.keys.some((keys) => matches(keys, e))) {
          // Stops the browser's own meaning of the key, like Ctrl+S saving
          // the web page or Ctrl+O opening a file in a new tab.
          e.preventDefault()
          shortcut.run(e)
          return
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}

// Does this key press match a shortcut like 'Mod+Shift+Z'?
export function matches(keys: string, e: KeyboardEvent) {
  const parts = keys.split('+')
  const key = parts[parts.length - 1]
  const wantMod = parts.includes('Mod')
  const wantShift = parts.includes('Shift')
  const wantAlt = parts.includes('Alt')

  if ((e.ctrlKey || e.metaKey) !== wantMod) return false
  if (e.altKey !== wantAlt) return false
  // Some keys, like '?', need Shift to type at all, so we don't check it.
  if (!SHIFT_NOT_CHECKED.has(key) && e.shiftKey !== wantShift) return false
  return keyMatches(key, e)
}

const SHIFT_NOT_CHECKED = new Set(['?', 'Plus'])

// `e.key` is the character the key types ('z', 'Z', '?'), and `e.code` is
// which physical key it is ('KeyZ', 'Digit1'). Letters use `e.key`, so they
// follow your keyboard layout. Digits and brackets use `e.code`, because
// with Shift or Alt held they type other characters (Alt+1 types '¡' on a Mac).
function keyMatches(key: string, e: KeyboardEvent) {
  switch (key) {
    case 'Plus':
      return e.code === 'Equal' || e.code === 'NumpadAdd'
    case 'Minus':
      return e.code === 'Minus' || e.code === 'NumpadSubtract'
    case '[':
      return e.code === 'BracketLeft'
    case ']':
      return e.code === 'BracketRight'
    case 'Arrows':
      return e.key.startsWith('Arrow')
    default:
      if (/^[0-9]$/.test(key)) return e.code === `Digit${key}`
      return e.key.toLowerCase() === key.toLowerCase()
  }
}

// True when the key press happened inside something you type into. A
// checkbox or button doesn't count, so shortcuts still work right after you
// click one.
export function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true
  if (target.tagName === 'INPUT') {
    const type = (target as HTMLInputElement).type
    return !['checkbox', 'radio', 'button', 'submit', 'color'].includes(type)
  }
  return false
}

// Turns 'Mod+Shift+Z' into 'Ctrl+Shift+Z', or '⌘⇧Z' on a Mac, for showing.
export function formatKeys(keys: string) {
  const parts = keys.split('+').map((part) => (IS_MAC ? MAC_NAMES[part] : PC_NAMES[part]) ?? NAMES[part] ?? part)
  return parts.join(IS_MAC ? '' : '+')
}

const PC_NAMES: Record<string, string> = { Mod: 'Ctrl' }
const MAC_NAMES: Record<string, string> = { Mod: '⌘', Shift: '⇧', Alt: '⌥', Backspace: '⌫' }
const NAMES: Record<string, string> = {
  Plus: '+',
  Minus: '−',
  Arrows: 'Arrow keys',
  Escape: 'Esc',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
}

// A button tooltip like "Undo (Ctrl+Z)".
export function withKeys(label: string, keys: string) {
  return `${label} (${formatKeys(keys)})`
}
