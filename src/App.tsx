import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ACTUAL_SIZE_PX_PER_MM, CARD_HEIGHT_MM, CARD_WIDTH_MM } from './editor/card'
import { CardCanvas } from './editor/CardCanvas'
import {
  blankTemplate,
  createElement,
  createImageElement,
  duplicateElement,
  newId,
  starterTemplate,
} from './editor/elements'
import { useHistory } from './editor/history'
import { pickFiles } from './editor/storage'
import type { CardElement, ElementType, Template } from './editor/types'
import { CardsView } from './cards/CardsView'
import { AssetsContext } from './library/AssetsContext'
import { BUILT_IN_ASSETS } from './library/builtins'
import { IMAGE_TYPES, isImageFile, loadLibrary, measureImage, readAssetFile, saveLibrary } from './library/storage'
import type { Asset } from './library/types'
import { ASSET_DRAG_TYPE } from './panels/AssetGrid'
import { AssetsPanel } from './panels/AssetsPanel'
import { FieldsPanel } from './panels/FieldsPanel'
import { LayersPanel } from './panels/LayersPanel'
import { PropertiesPanel } from './panels/PropertiesPanel'
import { ShortcutsDialog } from './panels/ShortcutsDialog'
import { Toolbar } from './panels/Toolbar'
import { downloadProject, loadSavedProject, parseProject, saveProject } from './project/storage'
import type { Card, Project } from './project/types'
import { isTyping, useShortcuts, withKeys, type Shortcut } from './shortcuts'
import './App.css'

type LeftTab = 'layers' | 'assets' | 'fields'
type Mode = 'design' | 'cards'

const MIN_ZOOM = 2
const MAX_ZOOM = 24

// The whole app. It owns the project data (the template and its cards) and
// passes pieces of it, plus functions to change it, down to everything else.
function App() {
  // Read the autosaved project once. Old saves may bring pictures that need
  // moving into the asset library (see `upgrade` in editor/storage.ts).
  const [saved] = useState(loadSavedProject)
  const history = useHistory<Project>(() => saved?.project ?? { template: starterTemplate(), cards: [] })
  const { template, cards } = history.present
  const changeProject = history.change

  // Undo history covers the template and the cards together, so these two
  // helpers change just one part of the project.
  const change = useCallback(
    (update: (t: Template) => Template, mergeKey?: string) =>
      changeProject((p) => {
        const next = update(p.template)
        return next === p.template ? p : { ...p, template: next }
      }, mergeKey),
    [changeProject],
  )
  const changeCards = useCallback(
    (update: (c: Card[]) => Card[], mergeKey?: string) =>
      changeProject((p) => ({ ...p, cards: update(p.cards) }), mergeKey && `cards:${mergeKey}`),
    [changeProject],
  )

  const [mode, setMode] = useState<Mode>('design')
  const [selectedCardId, setSelectedCardId] = useState<string | null>(cards[0]?.id ?? null)

  // The asset library: built-in samples plus your uploads.
  const [uploads, setUploads] = useState<Asset[]>([])
  const [libraryLoaded, setLibraryLoaded] = useState(false)
  const allAssets = useMemo(() => [...uploads, ...BUILT_IN_ASSETS], [uploads])
  const assetsById = useMemo(() => new Map(allAssets.map((a) => [a.id, a])), [allAssets])

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pixelsPerMm, setPixelsPerMm] = useState(6)
  const [showGrid, setShowGrid] = useState(true)
  const [snap, setSnap] = useState(true)
  const [gridStep, setGridStep] = useState(1)
  const [saveFailed, setSaveFailed] = useState(false)
  const [leftTab, setLeftTab] = useState<LeftTab>('layers')
  const workspaceRef = useRef<HTMLElement>(null)

  const selected = template.elements.find((el) => el.id === selectedId)

  // Autosave: shortly after the project stops changing, write it to browser
  // storage. Waiting a moment avoids re-saving on every single keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setSaveFailed(!saveProject(history.present)), 300)
    return () => clearTimeout(timer)
  }, [history.present])

  // Load the asset library once when the app starts...
  useEffect(() => {
    loadLibrary().then((stored) => {
      setUploads(mergeAssets(stored, saved?.assets ?? []))
      setLibraryLoaded(true)
    })
  }, [saved])

  // ...and save it whenever it changes. (Not before it has loaded, or we'd
  // overwrite the stored library with an empty one.)
  useEffect(() => {
    if (libraryLoaded) saveLibrary(uploads)
  }, [uploads, libraryLoaded])

  // ----- Changing elements -----

  const updateElement = useCallback(
    (id: string, patch: Partial<CardElement>, mergeKey?: string) => {
      change(
        (t) => ({
          ...t,
          elements: t.elements.map((el) => (el.id === id ? ({ ...el, ...patch } as CardElement) : el)),
        }),
        mergeKey && `${id}:${mergeKey}`,
      )
    },
    [change],
  )

  function addElement(type: ElementType) {
    // Images start as an empty picture box showing their name. Choose (or
    // upload) the picture later in Properties, or leave it empty for now.
    const el = createElement(type, template.elements)
    change((t) => ({ ...t, elements: [...t.elements, el] }))
    setSelectedId(el.id)
  }

  // ----- Assets -----

  // Adds image files to the library, and returns the new assets.
  async function importFiles(files: File[]): Promise<Asset[]> {
    const added = await Promise.all(files.filter(isImageFile).map(readAssetFile))
    setUploads((current) => [...added, ...current])
    return added
  }

  async function uploadFiles() {
    return importFiles(await pickFiles(IMAGE_TYPES, true))
  }

  // Places a library picture on the card, keeping its shape. Frames and
  // backgrounds fill the whole card; anything else starts at 20 mm.
  async function addAssetToCard(asset: Asset, at?: { x: number; y: number }) {
    const size = await measureImage(asset.src)
    const isFrame = asset.category === 'frames'
    const max = isFrame ? { width: CARD_WIDTH_MM, height: CARD_HEIGHT_MM } : { width: 20, height: 20 }
    const el = createImageElement(template.elements, asset, size, max, isFrame ? undefined : at)
    change((t) => ({ ...t, elements: [...t.elements, el] }))
    setSelectedId(el.id)
  }

  async function uploadForSelected() {
    if (!selected || selected.type !== 'image') return
    const [asset] = await uploadFiles()
    if (asset) updateElement(selected.id, { assetId: asset.id })
  }

  function renameAsset(asset: Asset) {
    const name = prompt('Rename asset', asset.name)?.trim()
    if (name) setUploads((current) => current.map((a) => (a.id === asset.id ? { ...a, name } : a)))
  }

  function deleteAsset(asset: Asset) {
    const onTemplate = template.elements.filter((el) => el.type === 'image' && el.assetId === asset.id).length
    const onCards = cards.filter((c) => Object.values(c.values).includes(asset.id)).length
    const users = onTemplate + onCards
    const warning = users > 0 ? `\n\nIt's used ${users} time(s) on the template or cards; those will be empty.` : ''
    if (!confirm(`Delete “${asset.name}” from your library? This can't be undone.${warning}`)) return
    setUploads((current) => current.filter((a) => a.id !== asset.id))
  }

  // Something was dropped on the card: a library asset, or files from outside.
  async function handleDrop(data: DataTransfer, at: { x: number; y: number }) {
    const assetId = data.getData(ASSET_DRAG_TYPE)
    const asset = assetId ? assetsById.get(assetId) : undefined
    if (asset) {
      await addAssetToCard(asset, at)
    } else {
      const [first] = await importFiles([...data.files])
      if (first) await addAssetToCard(first, at)
    }
  }

  const deleteSelected = useCallback(() => {
    if (!selectedId) return
    change((t) => ({ ...t, elements: t.elements.filter((el) => el.id !== selectedId) }))
    setSelectedId(null)
  }, [change, selectedId])

  const duplicateSelected = useCallback(() => {
    if (!selected) return
    const copy = duplicateElement(selected)
    change((t) => {
      const index = t.elements.findIndex((el) => el.id === selected.id)
      const elements = [...t.elements]
      elements.splice(index + 1, 0, copy)
      return { ...t, elements }
    })
    setSelectedId(copy.id)
  }, [change, selected])

  function moveLayer(id: string, direction: 'up' | 'down') {
    change((t) => {
      const elements = [...t.elements]
      const from = elements.findIndex((el) => el.id === id)
      // "Up" means drawn later, which is a higher index in the array.
      const to = direction === 'up' ? from + 1 : from - 1
      if (to < 0 || to >= elements.length) return t
      ;[elements[from], elements[to]] = [elements[to], elements[from]]
      return { ...t, elements }
    })
  }

  function toggleFlag(id: string, key: 'hidden' | 'locked') {
    const el = template.elements.find((e) => e.id === id)
    if (el) updateElement(id, { [key]: !el[key] })
  }

  // ----- Zoom -----

  function zoom(direction: 'in' | 'out' | 'fit') {
    if (direction === 'fit') {
      const box = workspaceRef.current?.getBoundingClientRect()
      if (!box) return
      // The canvas adds 8 mm of padding on each side of the card.
      const fit = Math.min(box.width / (CARD_WIDTH_MM + 16), box.height / (CARD_HEIGHT_MM + 16))
      setPixelsPerMm(clamp(Math.floor(fit * 10) / 10, MIN_ZOOM, MAX_ZOOM))
    } else {
      setPixelsPerMm((z) => clamp(direction === 'in' ? z * 1.25 : z / 1.25, MIN_ZOOM, MAX_ZOOM))
    }
  }

  // ----- Files -----

  function newProject() {
    if (!confirm('Start a new, empty template with no cards? (You can undo this.)')) return
    changeProject(() => ({ template: blankTemplate(), cards: [] }))
    setSelectedId(null)
    setSelectedCardId(null)
  }

  async function openProject() {
    const [file] = await pickFiles('.json,application/json')
    if (!file) return
    try {
      const loaded = parseProject(await file.text())
      setUploads((current) => mergeAssets(current, loaded.assets))
      changeProject(() => loaded.project)
      setSelectedId(null)
      setSelectedCardId(loaded.project.cards[0]?.id ?? null)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not open that file.')
    }
  }

  // ----- Copy and paste -----

  // Copied elements are kept inside the app (not on your computer's
  // clipboard). `offset` is how far the next paste lands from the original,
  // so pasting several times fans the copies out instead of stacking them.
  const [clipboard, setClipboard] = useState<{ element: CardElement; offset: number } | null>(null)

  function copySelected() {
    if (selected) setClipboard({ element: selected, offset: 2 })
  }

  function cutSelected() {
    if (!selected) return
    // After a cut, the first paste puts it back exactly where it was.
    setClipboard({ element: selected, offset: 0 })
    deleteSelected()
  }

  function paste() {
    if (!clipboard) return
    const { element, offset } = clipboard
    const copy = { ...element, id: newId(), x: round(element.x + offset), y: round(element.y + offset) }
    setClipboard({ element, offset: offset + 2 })
    change((t) => ({ ...t, elements: [...t.elements, copy] }))
    setSelectedId(copy.id)
  }

  // ----- Keyboard shortcuts -----

  const [showShortcuts, setShowShortcuts] = useState(false)

  // Moves the selection to the next (or previous) element in the Layers list.
  function selectNext(step: 1 | -1) {
    const topFirst = [...template.elements].reverse()
    if (topFirst.length === 0) return
    const index = topFirst.findIndex((el) => el.id === selectedId)
    const next = index === -1 ? (step === 1 ? 0 : topFirst.length - 1) : (index + step + topFirst.length) % topFirst.length
    setSelectedId(topFirst[next].id)
  }

  function moveLayerToEnd(id: string, end: 'front' | 'back') {
    change((t) => {
      const el = t.elements.find((e) => e.id === id)
      if (!el) return t
      const others = t.elements.filter((e) => e.id !== id)
      return { ...t, elements: end === 'front' ? [...others, el] : [el, ...others] }
    })
  }

  function toggleTextStyle(key: 'bold' | 'italic' | 'underline') {
    if (selected?.type === 'text') updateElement(selected.id, { [key]: !selected[key] })
  }

  function nudge(e: KeyboardEvent) {
    if (!selected || selected.locked) return
    // Arrow keys nudge by 0.5 mm, or by 5 mm with Shift held. Holding the
    // key down repeats the nudge, and the 'nudge' merge key makes one
    // long push a single undo step.
    const step = e.shiftKey ? 5 : 0.5
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
    updateElement(selected.id, { x: round(selected.x + dx), y: round(selected.y + dy) }, 'nudge')
  }

  // Every shortcut in the app. The "Keyboard shortcuts" list is built from
  // this too. The first one that matches a key press wins, so the order
  // matters when two could match.
  const designing = mode === 'design'
  const hasSelection = designing && !!selected
  const shortcuts: Shortcut[] = [
    // General
    { group: 'General', label: 'Show this list', keys: ['?'], run: () => setShowShortcuts(true) },
    { group: 'General', label: 'Undo', keys: ['Mod+Z'], run: history.undo },
    { group: 'General', label: 'Redo', keys: ['Mod+Shift+Z', 'Mod+Y'], run: history.redo },
    { group: 'General', label: 'Save as file', keys: ['Mod+S'], whileTyping: true,
      run: () => downloadProject(history.present, assetsById) },
    { group: 'General', label: 'Open a saved file', keys: ['Mod+O'], whileTyping: true, run: openProject },
    { group: 'General', label: 'Go to Design', keys: ['Alt+1'], whileTyping: true, run: () => setMode('design') },
    { group: 'General', label: 'Go to Cards', keys: ['Alt+2'], whileTyping: true, run: () => setMode('cards') },

    // Adding
    { group: 'Add to the card', label: 'Text', keys: ['T'], enabled: designing, run: () => addElement('text') },
    { group: 'Add to the card', label: 'Rectangle', keys: ['R'], enabled: designing, run: () => addElement('rect') },
    { group: 'Add to the card', label: 'Ellipse', keys: ['E'], enabled: designing, run: () => addElement('ellipse') },
    { group: 'Add to the card', label: 'Empty picture box', keys: ['I'], enabled: designing,
      run: () => addElement('image') },

    // Selection
    { group: 'Selected element', label: 'Select next / previous', keys: ['Tab', 'Shift+Tab'], enabled: designing,
      repeat: true, run: (e) => selectNext(e.shiftKey ? -1 : 1) },
    { group: 'Selected element', label: 'Leave a text box, or deselect', keys: ['Escape'], whileTyping: true,
      run: (e) => {
        if (isTyping(e.target)) (e.target as HTMLElement).blur()
        else setSelectedId(null)
      } },
    { group: 'Selected element', label: 'Nudge (Shift: bigger steps)', keys: ['Arrows', 'Shift+Arrows'],
      enabled: hasSelection, repeat: true, run: nudge },
    { group: 'Selected element', label: 'Edit its text', keys: ['Enter'], enabled: selected?.type === 'text' && designing,
      run: () => document.getElementById('text-content')?.focus() },
    { group: 'Selected element', label: 'Delete', keys: ['Delete', 'Backspace'], enabled: hasSelection,
      run: deleteSelected },
    { group: 'Selected element', label: 'Duplicate', keys: ['Mod+D'], enabled: hasSelection, run: duplicateSelected },
    { group: 'Selected element', label: 'Copy', keys: ['Mod+C'], enabled: hasSelection, run: copySelected },
    { group: 'Selected element', label: 'Cut', keys: ['Mod+X'], enabled: hasSelection, run: cutSelected },
    { group: 'Selected element', label: 'Paste', keys: ['Mod+V'], enabled: designing, run: paste },
    { group: 'Selected element', label: 'Hide / show', keys: ['Mod+Shift+H'], enabled: hasSelection,
      run: () => selected && toggleFlag(selected.id, 'hidden') },
    { group: 'Selected element', label: 'Lock / unlock', keys: ['Mod+Shift+L'], enabled: hasSelection,
      run: () => selected && toggleFlag(selected.id, 'locked') },

    // Layers
    { group: 'Layers', label: 'Bring forward', keys: ['Mod+]'], enabled: hasSelection,
      run: () => selected && moveLayer(selected.id, 'up') },
    { group: 'Layers', label: 'Send backward', keys: ['Mod+['], enabled: hasSelection,
      run: () => selected && moveLayer(selected.id, 'down') },
    { group: 'Layers', label: 'Bring to front', keys: ['Mod+Shift+]'], enabled: hasSelection,
      run: () => selected && moveLayerToEnd(selected.id, 'front') },
    { group: 'Layers', label: 'Send to back', keys: ['Mod+Shift+['], enabled: hasSelection,
      run: () => selected && moveLayerToEnd(selected.id, 'back') },

    // Text
    { group: 'Text (selected text element)', label: 'Bold', keys: ['Mod+B'], enabled: selected?.type === 'text' && designing,
      run: () => toggleTextStyle('bold') },
    { group: 'Text (selected text element)', label: 'Italic', keys: ['Mod+I'], enabled: selected?.type === 'text' && designing,
      run: () => toggleTextStyle('italic') },
    { group: 'Text (selected text element)', label: 'Underline', keys: ['Mod+U'],
      enabled: selected?.type === 'text' && designing, run: () => toggleTextStyle('underline') },
    // This one is handled by the text box itself (see PropertiesPanel.tsx).
    // It's listed here only so it shows up in the shortcuts list.
    { group: 'Text (selected text element)', label: 'While typing: style the selected words', keys: ['Mod+B', 'Mod+I', 'Mod+U'],
      enabled: false, run: () => {} },

    // View
    { group: 'View', label: 'Zoom in', keys: ['Mod+Plus'], enabled: designing, repeat: true, run: () => zoom('in') },
    { group: 'View', label: 'Zoom out', keys: ['Mod+Minus'], enabled: designing, repeat: true, run: () => zoom('out') },
    { group: 'View', label: 'Zoom to fit', keys: ['Mod+0'], enabled: designing, run: () => zoom('fit') },
    { group: 'View', label: 'Show / hide grid', keys: ['G'], enabled: designing, run: () => setShowGrid((v) => !v) },
    { group: 'View', label: 'Snap to grid on / off', keys: ['S'], enabled: designing, run: () => setSnap((v) => !v) },
  ]

  useShortcuts(shortcuts)

  return (
    <AssetsContext.Provider value={assetsById}>
      <div className={mode === 'design' ? 'app' : 'app cards-mode'}>
        <header className="topbar">
          <h1>TCG Templater</h1>
          <div className="tabs mode-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'design'} onClick={() => setMode('design')} title={withKeys('Design', 'Alt+1')}>
              Design
            </button>
            <button type="button" role="tab" aria-selected={mode === 'cards'} onClick={() => setMode('cards')} title={withKeys('Cards', 'Alt+2')}>
              Cards ({cards.length})
            </button>
          </div>
          {mode === 'design' ? (
            <Toolbar
              onAdd={addElement}
              onUndo={history.undo}
              onRedo={history.redo}
              canUndo={history.canUndo}
              canRedo={history.canRedo}
              zoomPercent={Math.round((pixelsPerMm / ACTUAL_SIZE_PX_PER_MM) * 100)}
              onZoom={zoom}
              showGrid={showGrid}
              onShowGrid={setShowGrid}
              snap={snap}
              onSnap={setSnap}
              gridStep={gridStep}
              onGridStep={setGridStep}
            />
          ) : (
            <div className="toolbar">
              <div className="tool-group">
                <button type="button" onClick={history.undo} disabled={!history.canUndo} title={withKeys('Undo', 'Mod+Z')}>↶</button>
                <button type="button" onClick={history.redo} disabled={!history.canRedo}
                  title={withKeys('Redo', 'Mod+Shift+Z')}>↷</button>
              </div>
            </div>
          )}
          <div className="tool-group">
            <button type="button" onClick={newProject}>New</button>
            <button type="button" onClick={openProject} title={withKeys('Open a saved file', 'Mod+O')}>Open…</button>
            <button type="button" onClick={() => downloadProject(history.present, assetsById)}
              title={withKeys('Save as file', 'Mod+S')}>Save as file</button>
            <button type="button" onClick={() => setShowShortcuts(true)} title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts">⌨</button>
          </div>
        </header>

        {showShortcuts && <ShortcutsDialog shortcuts={shortcuts} onClose={() => setShowShortcuts(false)} />}

        {mode === 'cards' && (
          <CardsView
            template={template}
            cards={cards}
            assets={allAssets}
            assetsById={assetsById}
            selectedCardId={selectedCardId}
            onSelectCard={setSelectedCardId}
            onChangeCards={changeCards}
            onEditTemplate={() => setMode('design')}
          />
        )}

        {mode === 'design' && (
          <>
            <aside className="panel panel-left">
              <div className="tabs" role="tablist">
                {(['layers', 'assets', 'fields'] as const).map((tab) => (
                  <button key={tab} type="button" role="tab" aria-selected={leftTab === tab} onClick={() => setLeftTab(tab)}>
                    {tab}
                  </button>
                ))}
              </div>
              {leftTab === 'layers' && (
                <LayersPanel
                  elements={template.elements}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onToggle={toggleFlag}
                  onMove={moveLayer}
                />
              )}
              {leftTab === 'assets' && (
                <AssetsPanel
                  assets={allAssets}
                  onAdd={(asset) => addAssetToCard(asset)}
                  onImport={importFiles}
                  onPickFiles={uploadFiles}
                  onRename={renameAsset}
                  onDelete={deleteAsset}
                />
              )}
              {leftTab === 'fields' && (
                <FieldsPanel
                  elements={template.elements}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onChangeText={(id, text) => updateElement(id, { text }, 'text')}
                />
              )}
            </aside>

            <main className="workspace" ref={workspaceRef}>
              <CardCanvas
                template={template}
                selectedId={selectedId}
                pixelsPerMm={pixelsPerMm}
                showGrid={showGrid}
                gridStep={gridStep}
                snap={snap}
                onSelect={setSelectedId}
                onChange={(id, patch) => updateElement(id, patch)}
                onDrop={handleDrop}
              />
              {saveFailed && <p className="warning">Autosave failed. Use “Save as file” to keep your work.</p>}
            </main>

            <aside className="panel panel-right">
              <PropertiesPanel
                template={template}
                selected={selected}
                onTemplateChange={(patch, key) => change((t) => ({ ...t, ...patch }), `template:${key}`)}
                onElementChange={(patch, key) => selected && updateElement(selected.id, patch, key)}
                assets={allAssets}
                onUploadImage={uploadForSelected}
              />
              {selected && (
                <div className="panel-actions">
                  <button type="button" onClick={duplicateSelected} title={withKeys('Duplicate', 'Mod+D')}>Duplicate</button>
                  <button type="button" className="danger" onClick={deleteSelected} title={withKeys('Delete', 'Delete')}>
                    Delete
                  </button>
                </div>
              )}
            </aside>
          </>
        )}
      </div>
    </AssetsContext.Provider>
  )
}

// Adds assets from `extra` that aren't already in `current`.
function mergeAssets(current: Asset[], extra: Asset[]) {
  const known = new Set(current.map((a) => a.id))
  return [...extra.filter((a) => !known.has(a.id)), ...current]
}

function round(value: number) {
  return Number(value.toFixed(2))
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export default App
