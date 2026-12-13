import { type Shortcut, useShortcuts } from '../shortcuts'
import { duplicateElement, newId } from './elements'
import type { CardElement, ElementType } from './types'

// The template designer and the asset designer are both "editors": a canvas
// of elements you select, move and style. This file gives both of them the
// same shortcuts, so they behave alike and the code lives in one place.

// Copied elements are kept inside the app (not on your computer's clipboard),
// so you can copy from a design and paste onto the template, or the other way
// round. `offset` is how far the next paste lands from the original, so
// pasting several times fans the copies out instead of stacking them.
export type Clipboard = { element: CardElement; offset: number } | null

// What an editor gives us so its shortcuts can work.
export type Editor = {
  // False switches every shortcut here off (when this editor isn't on screen).
  active: boolean
  elements: CardElement[]
  selected: CardElement | undefined
  select: (id: string | null) => void
  // Changes the list of elements. `mergeKey` works like in history.ts.
  changeElements: (update: (elements: CardElement[]) => CardElement[], mergeKey?: string) => void
  add: (type: ElementType) => void
  zoom: (direction: 'in' | 'out' | 'fit') => void
  toggleGrid: () => void
  toggleSnap: () => void
  // How far the arrow keys move things, in mm: without and with Shift.
  nudgeSteps: [number, number]
  clipboard: Clipboard
  setClipboard: (clip: Clipboard) => void
}

// Turns on an editor's shortcuts, and returns them for the shortcuts list.
export function useEditorShortcuts(ed: Editor, extra: Shortcut[] = []): Shortcut[] {
  const shortcuts = [...extra, ...editorShortcuts(ed)]
  useShortcuts(shortcuts)
  return shortcuts
}

function editorShortcuts(ed: Editor): Shortcut[] {
  const { selected } = ed
  const on = ed.active
  const hasSelection = on && !!selected
  const isText = on && selected?.type === 'text'

  const update = (patch: Partial<CardElement>, mergeKey?: string) =>
    selected &&
    ed.changeElements(
      (els) => els.map((el) => (el.id === selected.id ? ({ ...el, ...patch } as CardElement) : el)),
      mergeKey && `${selected.id}:${mergeKey}`,
    )

  function remove() {
    if (!selected) return
    ed.changeElements((els) => els.filter((el) => el.id !== selected.id))
    ed.select(null)
  }

  // Puts `el` into the list just above the selected element (or on top).
  function insert(el: CardElement) {
    ed.changeElements((els) => {
      const index = els.findIndex((e) => e.id === selected?.id)
      const next = [...els]
      next.splice(index === -1 ? els.length : index + 1, 0, el)
      return next
    })
    ed.select(el.id)
  }

  function paste() {
    if (!ed.clipboard) return
    const { element, offset } = ed.clipboard
    insert({ ...element, id: newId(), x: round(element.x + offset), y: round(element.y + offset) })
    ed.setClipboard({ element, offset: offset + 2 })
  }

  // Moves the selection to the next (or previous) element in the Layers list.
  function selectNext(step: 1 | -1) {
    const topFirst = [...ed.elements].reverse()
    if (topFirst.length === 0) return
    const index = topFirst.findIndex((el) => el.id === selected?.id)
    const next = index === -1 ? (step === 1 ? 0 : topFirst.length - 1) : (index + step + topFirst.length) % topFirst.length
    ed.select(topFirst[next].id)
  }

  // "Up" means drawn later, which is a higher index in the list.
  function moveLayer(to: 'up' | 'down' | 'front' | 'back') {
    if (!selected) return
    ed.changeElements((els) => {
      const from = els.findIndex((el) => el.id === selected.id)
      const others = els.filter((el) => el.id !== selected.id)
      const index = { up: from + 1, down: from - 1, front: others.length, back: 0 }[to]
      if (index < 0 || index > others.length) return els
      others.splice(index, 0, selected)
      return others
    })
  }

  function nudge(e: KeyboardEvent) {
    if (!selected || selected.locked) return
    // Holding an arrow down repeats the nudge, and the 'nudge' merge key
    // makes one long push a single undo step.
    const step = e.shiftKey ? ed.nudgeSteps[1] : ed.nudgeSteps[0]
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
    update({ x: round(selected.x + dx), y: round(selected.y + dy) }, 'nudge')
  }

  function toggleTextStyle(key: 'bold' | 'italic' | 'underline') {
    if (selected?.type === 'text') update({ [key]: !selected[key] })
  }

  return [
    // Adding
    { group: 'Add', label: 'Text', keys: ['T'], enabled: on, run: () => ed.add('text') },
    { group: 'Add', label: 'Rectangle', keys: ['R'], enabled: on, run: () => ed.add('rect') },
    { group: 'Add', label: 'Ellipse', keys: ['E'], enabled: on, run: () => ed.add('ellipse') },
    { group: 'Add', label: 'Polygon or star', keys: ['P'], enabled: on, run: () => ed.add('polygon') },
    { group: 'Add', label: 'Picture', keys: ['I'], enabled: on, run: () => ed.add('image') },

    // Selection
    { group: 'Selected element', label: 'Select next / previous', keys: ['Tab', 'Shift+Tab'], enabled: on,
      repeat: true, run: (e) => selectNext(e.shiftKey ? -1 : 1) },
    { group: 'Selected element', label: 'Deselect', keys: ['Escape'], enabled: on, run: () => ed.select(null) },
    { group: 'Selected element', label: 'Nudge (Shift: bigger steps)', keys: ['Arrows', 'Shift+Arrows'],
      enabled: hasSelection, repeat: true, run: nudge },
    { group: 'Selected element', label: 'Edit its text', keys: ['Enter'], enabled: isText,
      run: () => document.getElementById('text-content')?.focus() },
    { group: 'Selected element', label: 'Delete', keys: ['Delete', 'Backspace'], enabled: hasSelection, run: remove },
    { group: 'Selected element', label: 'Duplicate', keys: ['Mod+D'], enabled: hasSelection,
      run: () => selected && insert(duplicateElement(selected)) },
    { group: 'Selected element', label: 'Copy', keys: ['Mod+C'], enabled: hasSelection,
      run: () => selected && ed.setClipboard({ element: selected, offset: 2 }) },
    { group: 'Selected element', label: 'Cut', keys: ['Mod+X'], enabled: hasSelection,
      run: () => {
        if (!selected) return
        // After a cut, the first paste puts it back exactly where it was.
        ed.setClipboard({ element: selected, offset: 0 })
        remove()
      } },
    { group: 'Selected element', label: 'Paste', keys: ['Mod+V'], enabled: on, run: paste },
    { group: 'Selected element', label: 'Hide / show', keys: ['Mod+Shift+H'], enabled: hasSelection,
      run: () => update({ hidden: !selected?.hidden }) },
    { group: 'Selected element', label: 'Lock / unlock', keys: ['Mod+Shift+L'], enabled: hasSelection,
      run: () => update({ locked: !selected?.locked }) },

    // Layers
    { group: 'Layers', label: 'Bring forward', keys: ['Mod+]'], enabled: hasSelection, run: () => moveLayer('up') },
    { group: 'Layers', label: 'Send backward', keys: ['Mod+['], enabled: hasSelection, run: () => moveLayer('down') },
    { group: 'Layers', label: 'Bring to front', keys: ['Mod+Shift+]'], enabled: hasSelection,
      run: () => moveLayer('front') },
    { group: 'Layers', label: 'Send to back', keys: ['Mod+Shift+['], enabled: hasSelection,
      run: () => moveLayer('back') },

    // Text
    { group: 'Text', label: 'Bold', keys: ['Mod+B'], enabled: isText, run: () => toggleTextStyle('bold') },
    { group: 'Text', label: 'Italic', keys: ['Mod+I'], enabled: isText, run: () => toggleTextStyle('italic') },
    { group: 'Text', label: 'Underline', keys: ['Mod+U'], enabled: isText, run: () => toggleTextStyle('underline') },
    // This one is handled by the text box itself (see PropertiesPanel.tsx).
    // It's listed here only so it shows up in the shortcuts list.
    { group: 'Text', label: 'While typing: style the selected words', keys: ['Mod+B', 'Mod+I', 'Mod+U'],
      enabled: false, run: () => {} },

    // View
    { group: 'View', label: 'Zoom in', keys: ['Mod+Plus'], enabled: on, repeat: true, run: () => ed.zoom('in') },
    { group: 'View', label: 'Zoom out', keys: ['Mod+Minus'], enabled: on, repeat: true, run: () => ed.zoom('out') },
    { group: 'View', label: 'Zoom to fit', keys: ['Mod+0'], enabled: on, run: () => ed.zoom('fit') },
    { group: 'View', label: 'Show / hide grid', keys: ['G'], enabled: on, run: ed.toggleGrid },
    { group: 'View', label: 'Snap to grid on / off', keys: ['S'], enabled: on, run: ed.toggleSnap },
  ]
}

function round(value: number) {
  return Number(value.toFixed(2))
}
