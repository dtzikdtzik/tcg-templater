import type { Shortcut } from '../shortcuts'

export type TableActions = { flip: () => void; tap: () => void; toHand: () => void; draw: () => void; shuffle: () => void }

// The Table tab's keys. App.tsx calls this with no actions to list them in
// the shortcuts list, so the list and the keys come from the same place.
export function tableShortcuts(actions: TableActions | null): Shortcut[] {
  const run = (key: keyof TableActions) => () => actions?.[key]()
  const enabled = actions !== null
  return [
    { group: 'Table', label: 'Draw a card', keys: ['D'], enabled, run: run('draw') },
    { group: 'Table', label: 'Shuffle the deck', keys: ['S'], enabled, run: run('shuffle') },
    { group: 'Table', label: 'Flip the selected card', keys: ['F'], enabled, run: run('flip') },
    { group: 'Table', label: 'Tap (turn sideways)', keys: ['T'], enabled, run: run('tap') },
    { group: 'Table', label: 'Selected card to hand', keys: ['H'], enabled, run: run('toHand') },
  ]
}
