import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ACTUAL_SIZE_PX_PER_MM, cardSize } from './editor/card'
import { CardCanvas } from './editor/CardCanvas'
import {
  createElement,
  createImageElement,
  duplicateElement,
  starterTemplate,
} from './editor/elements'
import { type Clipboard, useEditorShortcuts } from './editor/editorShortcuts'
import { useHistory } from './editor/history'
import { pickFiles } from './editor/storage'
import type { CardElement, ElementType, Template } from './editor/types'
import { CardsView } from './cards/CardsView'
import { AssetDesigner } from './designer/AssetDesigner'
import { useDesigns } from './designer/useDesigns'
import { AssetsContext } from './library/AssetsContext'
import { BUILT_IN_ASSETS } from './library/builtins'
import { IMAGE_TYPES, isImageFile, loadLibrary, measureImage, readAssetFile, saveLibrary } from './library/storage'
import type { Asset, AssetCredit } from './library/types'
import { ASSET_DRAG_TYPE } from './panels/AssetGrid'
import { AssetsPanel } from './panels/AssetsPanel'
import { FieldsPanel } from './panels/FieldsPanel'
import { LayersPanel } from './panels/LayersPanel'
import { PropertiesPanel } from './panels/PropertiesPanel'
import { ImportDialog } from './panels/ImportDialog'
import { NewProjectDialog } from './panels/NewProjectDialog'
import { ShortcutsDialog } from './panels/ShortcutsDialog'
import { HelpDialog } from './help/HelpDialog'
import { CreditDialog } from './panels/CreditDialog'
import { CreditsDialog } from './panels/CreditsDialog'
import { usedAssetIds } from './project/usedAssets'
import { Toolbar } from './panels/Toolbar'
import { CardStrip } from './panels/CardStrip'
import { ThemePicker } from './panels/ThemePicker'
import { useTheme } from './theme'
import type { ImportResult } from './importers/cardconjurer'
import { downloadProject, loadSavedProject, parseProject, saveProject } from './project/storage'
import type { SampleProject } from './project/samples'
import { applyCard } from './project/cards'
import type { Card, Keyword, Note, NoteTarget, Project } from './project/types'
import { CardInfo } from './rules/CardInfo'
import { allTags, newId, targetLabel } from './rules/model'
import { QuickNoteDialog } from './rules/QuickNoteDialog'
import { type RulesPage, RulesView } from './rules/RulesView'
import { isTyping, type Shortcut, useShortcuts, withKeys } from './shortcuts'
import { tableShortcuts } from './table/shortcuts'
import { TableView } from './table/TableView'
import { GameView } from './game/GameView'
import { useFitWhen, usePhone, usePinchZoom } from './mobile'
import './App.css'

type LeftTab = 'layers' | 'assets' | 'fields'
type Mode = 'design' | 'cards' | 'assets' | 'rules' | 'table' | 'game'
// On phones, the side panels slide up from the bottom one at a time.
// 'left' and 'right' say which one is up, null means none (just the card).
type Sheet = 'left' | 'right' | null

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
  // The app's look: Gallery or Riso Print (see theme.ts).
  const [theme, setTheme] = useTheme()
  // Which section of the Rules tab is open.
  const [rulesPage, setRulesPage] = useState<RulesPage>(null)

  // ----- Phones -----
  // `phone` is true on small screens (see mobile.ts). The layout itself is
  // all in App.css; here we only keep track of which panel is showing.
  const phone = usePhone()
  // Remembered together with the tab it belongs to, so switching tabs
  // starts with no panel up, without needing an extra effect to reset it.
  const [sheetState, setSheetState] = useState<{ mode: Mode; sheet: Sheet }>({ mode, sheet: null })
  const sheet = sheetState.mode === mode ? sheetState.sheet : null
  const showSheet = (next: Sheet) => setSheetState({ mode, sheet: next })
  // The New / Open / Import / Save menu, folded behind ☰ on phones.
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedCardId, setSelectedCardId] = useState<string | null>(cards[0]?.id ?? null)
  // The card shown on the big Design canvas (picked in the card strip), or
  // null for the bare template. A deleted card simply stops being found.
  const [previewCardId, setPreviewCardId] = useState<string | null>(null)
  // Phones have no card strip, so they always show the template.
  const previewCard = phone ? undefined : cards.find((c) => c.id === previewCardId)

  // The asset designer's designs live here, so they stay put when you switch tabs.
  const designs = useDesigns()
  const [openDesignId, setOpenDesignId] = useState<string | null>(null)
  // A spot in the top bar where the asset designer puts its toolbar.
  const [toolbarSlot, setToolbarSlot] = useState<HTMLDivElement | null>(null)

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
  // Pinch with two fingers to zoom the card.
  usePinchZoom(workspaceRef, (factor) => setPixelsPerMm((z) => clamp(z * factor, MIN_ZOOM, MAX_ZOOM)), mode)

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
    const el = createElement(type, template.elements, cardSize(template))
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
  // backgrounds fill the whole card, sample art starts at 50 mm wide, and
  // anything else at 20 mm.
  async function addAssetToCard(asset: Asset, at?: { x: number; y: number }) {
    const size = await measureImage(asset.src)
    const card = cardSize(template)
    const isFrame = asset.category === 'frames'
    const max = isFrame ? card : asset.category === 'art' ? { width: 50, height: 50 } : { width: 20, height: 20 }
    const centre = { x: card.width / 2, y: card.height / 2 }
    const el = createImageElement(template.elements, asset, size, max, isFrame ? centre : (at ?? centre))
    change((t) => ({ ...t, elements: [...t.elements, el] }))
    setSelectedId(el.id)
  }

  async function uploadForSelected() {
    if (!selected || selected.type !== 'image') return
    const [asset] = await uploadFiles()
    if (asset) updateElement(selected.id, { assetId: asset.id })
  }

  // A picture saved from the asset designer: new, or replacing an older save.
  function saveDesignedAsset(asset: Asset) {
    setUploads((current) =>
      current.some((a) => a.id === asset.id)
        ? current.map((a) => (a.id === asset.id ? asset : a))
        : [asset, ...current],
    )
  }

  function editDesign(asset: Asset) {
    setOpenDesignId(asset.designId ?? null)
    setMode('assets')
  }

  function renameAsset(asset: Asset) {
    const name = prompt('Rename asset', asset.name)?.trim()
    if (name) setUploads((current) => current.map((a) => (a.id === asset.id ? { ...a, name } : a)))
  }

  // A short code lets you write the picture into text as {code}, like {R}.
  function setAssetCode(asset: Asset) {
    const answer = prompt('Short code for writing this picture into text. For example, R lets you type {R}.\n'
      + 'Leave empty for none.', asset.code ?? '')
    if (answer === null) return
    const code = answer.replace(/[{}\s]/g, '')
    setUploads((current) => current.map((a) => (a.id === asset.id ? { ...a, code: code || undefined } : a)))
  }

  // ----- Credits -----
  // The picture whose © details are open, and whether the Credits list is.
  const [creditAsset, setCreditAsset] = useState<Asset | null>(null)
  const [showCredits, setShowCredits] = useState(false)

  function setAssetCredit(asset: Asset, credit: AssetCredit | undefined) {
    if (asset.builtIn) return
    setUploads((current) => current.map((a) => (a.id === asset.id ? { ...a, credit } : a)))
  }

  // Writes the credits into a "Credits" chapter of the rulebook (making it if
  // needed) and opens it there.
  function putCreditsInRulebook(list: string) {
    const text = 'Pictures used in this game:\n\n' + list
    const existing = (history.present.rules ?? []).find((r) => r.title.trim().toLowerCase() === 'credits')
    const id = existing?.id ?? newId('rule')
    changeProject((p) => {
      const rules = p.rules ?? []
      return {
        ...p,
        rules: existing
          ? rules.map((r) => (r.id === id ? { ...r, text } : r))
          : [...rules, { id, title: 'Credits', text }],
      }
    })
    setRulesPage({ kind: 'section', id })
    setMode('rules')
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
      const workspace = workspaceRef.current
      if (!workspace) return
      // The room inside the workspace's padding (on big screens, the padding
      // keeps the card clear of the floating panels and the card strip).
      const style = getComputedStyle(workspace)
      const width = workspace.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const height = workspace.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      // The canvas adds 8 mm of padding on each side of the card.
      const card = cardSize(template)
      const fit = Math.min(width / (card.width + 16), height / (card.height + 16))
      setPixelsPerMm(clamp(Math.floor(fit * 10) / 10, MIN_ZOOM, MAX_ZOOM))
    } else {
      setPixelsPerMm((z) => clamp(direction === 'in' ? z * 1.25 : z / 1.25, MIN_ZOOM, MAX_ZOOM))
    }
  }

  // On phones, re-fit the card whenever a panel slides up or down, since
  // that changes how much room there is.
  useFitWhen(phone, `${mode}:${sheet}:${template.landscape}`, () => mode === 'design' && zoom('fit'))
  // On bigger screens, fit the card between the floating panels when you
  // come to the Design tab (or the card strip appears or goes away).
  useFitWhen(!phone, `${mode}:${template.landscape}:${cards.length > 0}`, () => mode === 'design' && zoom('fit'))

  // ----- Files -----

  // "New" opens a dialog to pick a blank card or a sample project.
  const [showNew, setShowNew] = useState(false)

  function startProject(sample: SampleProject) {
    const project = sample.create()
    changeProject(() => project)
    setSelectedId(null)
    setSelectedCardId(project.cards[0]?.id ?? null)
    setShowNew(false)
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

  // "Import…" brings in cards made with Card Conjurer (see importers/).
  const [showImport, setShowImport] = useState(false)

  function finishImport(result: ImportResult) {
    setUploads((current) => mergeAssets(current, result.assets))
    changeProject(() => result.project)
    setSelectedId(null)
    setSelectedCardId(result.project.cards[0]?.id ?? null)
  }

  // ----- Rules and notes -----

  // The quick note pop-up, and what the new note will be about.
  const [noteDialog, setNoteDialog] = useState<{ about?: NoteTarget } | null>(null)

  // What you're looking at right now, which a quick note gets attached to:
  // the selected element in Design, the selected card in Cards, or the open
  // section or keyword in Rules.
  function currentTarget(): NoteTarget | undefined {
    if (mode === 'design' && selectedId) return { kind: 'element', id: selectedId }
    if (mode === 'cards' && selectedCardId) return { kind: 'card', id: selectedCardId }
    if (mode === 'rules' && rulesPage?.kind === 'section') return { kind: 'rule', id: rulesPage.id }
    if (mode === 'rules' && rulesPage?.kind === 'glossary' && rulesPage.keywordId) {
      return { kind: 'keyword', id: rulesPage.keywordId }
    }
    return undefined
  }

  const addNote = (note: Note) => {
    changeProject((p) => ({ ...p, notes: [...(p.notes ?? []), note] }))
    setNoteDialog(null)
  }
  const changeNote = (id: string, note: Note | null) =>
    changeProject((p) => ({ ...p, notes: (p.notes ?? []).flatMap((n) => (n.id !== id ? [n] : note ? [note] : [])) }))

  // Jumps to what a note (or keyword link) points at, on whichever tab it's on.
  function openTarget(target: NoteTarget) {
    showSheet(null)
    if (target.kind === 'card') {
      setSelectedCardId(target.id)
      setMode('cards')
    } else if (target.kind === 'element') {
      setSelectedId(target.id)
      setMode('design')
    } else if (target.kind === 'rule') {
      setRulesPage({ kind: 'section', id: target.id })
      setMode('rules')
    } else {
      setRulesPage({ kind: 'glossary', keywordId: target.id })
      setMode('rules')
    }
  }
  const openKeyword = (keyword: Keyword) => openTarget({ kind: 'keyword', id: keyword.id })

  // ----- Keyboard shortcuts -----

  const [showShortcuts, setShowShortcuts] = useState(false)
  // The Instructions pop-up (see help/).
  const [showHelp, setShowHelp] = useState(false)
  // Shared by both designers, so you can copy from one and paste in the other.
  const [clipboard, setClipboard] = useState<Clipboard>(null)

  // The template designer's shortcuts. The asset designer turns on the same
  // ones for itself (see AssetDesigner.tsx).
  const designShortcuts = useEditorShortcuts({
    active: mode === 'design',
    elements: template.elements,
    selected,
    select: setSelectedId,
    changeElements: (update, mergeKey) => change((t) => ({ ...t, elements: update(t.elements) }), mergeKey),
    add: addElement,
    zoom,
    toggleGrid: () => setShowGrid((v) => !v),
    toggleSnap: () => setSnap((v) => !v),
    nudgeSteps: [0.5, 5],
    clipboard,
    setClipboard,
  })

  // The asset designer has its own undo history, so these only work elsewhere.
  const notInAssets = mode !== 'assets'
  const generalShortcuts: Shortcut[] = [
    { group: 'General', label: 'Show this list', keys: ['?'], run: () => setShowShortcuts(true) },
    { group: 'General', label: 'Instructions', keys: ['F1'], whileTyping: true, run: () => setShowHelp(true) },
    { group: 'General', label: 'Undo', keys: ['Mod+Z'], enabled: notInAssets, run: history.undo },
    { group: 'General', label: 'Redo', keys: ['Mod+Shift+Z', 'Mod+Y'], enabled: notInAssets, run: history.redo },
    { group: 'General', label: 'Save as file', keys: ['Mod+S'], enabled: notInAssets, whileTyping: true,
      run: () => downloadProject(history.present, assetsById) },
    { group: 'General', label: 'Open a saved file', keys: ['Mod+O'], enabled: notInAssets, whileTyping: true,
      run: openProject },
    { group: 'General', label: 'Go to Design', keys: ['Alt+1'], whileTyping: true, run: () => setMode('design') },
    { group: 'General', label: 'Go to Cards', keys: ['Alt+2'], whileTyping: true, run: () => setMode('cards') },
    { group: 'General', label: 'Go to Asset designer', keys: ['Alt+3'], whileTyping: true,
      run: () => setMode('assets') },
    { group: 'General', label: 'Go to Rules', keys: ['Alt+4'], whileTyping: true, run: () => setMode('rules') },
    { group: 'General', label: 'Go to Table', keys: ['Alt+5'], whileTyping: true, run: () => setMode('table') },
    { group: 'General', label: 'Go to Game', keys: ['Alt+6'], whileTyping: true, run: () => setMode('game') },
    { group: 'General', label: 'Write a quick note', keys: ['N'], run: () => setNoteDialog({ about: currentTarget() }) },
  ]
  // Esc also deselects (that one is in the designers' lists), but only when
  // you're not typing. This one only leaves the text box when you are.
  const leaveTextBox: Shortcut = {
    group: 'General', label: 'Leave a text box', keys: ['Escape'], whileTyping: true,
    run: (e) => isTyping(e.target) && (e.target as HTMLElement).blur(),
  }

  useShortcuts([...generalShortcuts, leaveTextBox])
  // Everything, for the shortcuts list.
  // The Table tab runs its own keys while it's open (see table/TableView.tsx).
  const shortcuts = [...generalShortcuts, ...designShortcuts, ...tableShortcuts(null), leaveTextBox]

  // The Design tab's tools. On phones they sit in the top bar; on bigger
  // screens they float above the card (see .floating-toolbar in App.css).
  const designToolbar = (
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
  )

  return (
    <AssetsContext.Provider value={assetsById}>
      <div className={['app', mode === 'design' && !phone && 'gallery',
        mode === 'design' && !phone && cards.length > 0 && 'with-strip', mode === 'cards' && 'cards-mode', mode === 'rules' && 'rules-mode', mode === 'table' && 'table-mode', mode === 'game' && 'game-mode', sheet && `sheet-${sheet}`, menuOpen && 'menu-open']
        .filter(Boolean).join(' ')}>
        <header className="topbar">
          <h1>TCG Templater</h1>
          <div className="tabs mode-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'design'} onClick={() => setMode('design')}
              title={withKeys('Design', 'Alt+1')}>
              Design
            </button>
            <button type="button" role="tab" aria-selected={mode === 'cards'} onClick={() => setMode('cards')}
              title={withKeys('Cards', 'Alt+2')}>
              Cards ({cards.length})
            </button>
            <button type="button" role="tab" aria-selected={mode === 'assets'} onClick={() => setMode('assets')}
              title={withKeys('Asset designer', 'Alt+3')}>
              {/* Phones only have room for the short name (see App.css). */}
              <span className="long-label">Asset designer</span><span className="short-label">Assets</span>
            </button>
            <button type="button" role="tab" aria-selected={mode === 'rules'} onClick={() => setMode('rules')}
              title={withKeys('Rulebook, keywords and design notes', 'Alt+4')}>
              Rules
            </button>
            <button type="button" role="tab" aria-selected={mode === 'table'} onClick={() => setMode('table')}
              title={withKeys('Try your cards on a virtual table', 'Alt+5')}>
              Table
            </button>
            <button type="button" role="tab" aria-selected={mode === 'game'} onClick={() => setMode('game')}
              title={withKeys('How your game is played: setup, turns and card abilities', 'Alt+6')}>
              Game
            </button>
          </div>
          {mode === 'assets' ? (
            <div className="toolbar-slot" ref={setToolbarSlot} />
          ) : mode === 'design' ? (
            phone ? designToolbar : <div className="toolbar" />
          ) : (
            <div className="toolbar">
              <div className="tool-group">
                <button type="button" onClick={history.undo} disabled={!history.canUndo} title={withKeys('Undo', 'Mod+Z')}>↶</button>
                <button type="button" onClick={history.redo} disabled={!history.canRedo}
                  title={withKeys('Redo', 'Mod+Shift+Z')}>↷</button>
              </div>
            </div>
          )}
          {/* These work on the card project, so they're hidden in the asset designer. */}
          {mode !== 'assets' && (
            <button type="button" className="menu-button" aria-expanded={menuOpen} aria-label="File menu"
              onClick={() => setMenuOpen((v) => !v)}>☰</button>
          )}
          {mode !== 'assets' && (
            // On phones this is a drop-down menu. Any click inside closes it.
            <div className="tool-group file-actions" onClick={() => setMenuOpen(false)}>
              <button type="button" onClick={() => setShowNew(true)} title="Start from a blank card or a sample project">New…</button>
              <button type="button" onClick={openProject} title={withKeys('Open a saved file', 'Mod+O')}>Open…</button>
              <button type="button" onClick={() => setShowImport(true)}
                title="Bring in cards made with Card Conjurer">Import…</button>
              <button type="button" onClick={() => downloadProject(history.present, assetsById)}
                title={withKeys('Save as file', 'Mod+S')}>Save as file</button>
              <button type="button" onClick={() => setShowCredits(true)}
                title="Who made the pictures you use, and their licences">Credits…</button>
              <ThemePicker theme={theme} onChange={setTheme} className="in-menu" />
            </div>
          )}
          <ThemePicker theme={theme} onChange={setTheme} className="in-topbar" />
          <button type="button" className="note-button" onClick={() => setNoteDialog({ about: currentTarget() })}
            title={withKeys('Write a quick note', 'N')} aria-label="Write a quick note">
            ✎<span className="long-label"> Note</span>
          </button>
          <button type="button" className="help-button" onClick={() => setShowHelp(true)}
            title={withKeys('How to use the app, plus design tips', 'F1')} aria-label="Instructions">
            <span aria-hidden>📖</span><span className="help-button-label">Instructions</span>
          </button>
          <button type="button" className="shortcuts-button" onClick={() => setShowShortcuts(true)}
            title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">⌨</button>
        </header>

        {showShortcuts && <ShortcutsDialog shortcuts={shortcuts} onClose={() => setShowShortcuts(false)} />}
        {showHelp && (
          <HelpDialog onClose={() => setShowHelp(false)}
            onShowShortcuts={() => { setShowHelp(false); setShowShortcuts(true) }} />
        )}
        {showNew && <NewProjectDialog onPick={startProject} onClose={() => setShowNew(false)} />}
        {noteDialog && (
          <QuickNoteDialog
            about={noteDialog.about}
            aboutLabel={noteDialog.about && targetLabel(noteDialog.about, history.present)}
            tags={allTags(history.present.notes ?? [])}
            onSave={addNote}
            onClose={() => setNoteDialog(null)}
          />
        )}
        {showCredits && (
          <CreditsDialog
            used={[...usedAssetIds(history.present, assetsById)].flatMap((id) => assetsById.get(id) ?? [])}
            library={allAssets}
            onEdit={setCreditAsset}
            onAddToRulebook={putCreditsInRulebook}
            onClose={() => setShowCredits(false)}
          />
        )}
        {creditAsset && (
          <CreditDialog
            // Show the latest version, in case it changed while open.
            asset={assetsById.get(creditAsset.id) ?? creditAsset}
            onSave={(credit) => setAssetCredit(creditAsset, credit)}
            onClose={() => setCreditAsset(null)}
          />
        )}
        {showImport && <ImportDialog library={uploads} onImport={finishImport} onClose={() => setShowImport(false)} />}

        {mode === 'assets' && (
          <AssetDesigner
            designs={designs}
            openId={openDesignId}
            onOpen={setOpenDesignId}
            assets={allAssets}
            assetsById={assetsById}
            onSaveAsset={saveDesignedAsset}
            onUploadFiles={uploadFiles}
            toolbarSlot={toolbarSlot}
            clipboard={clipboard}
            onClipboard={setClipboard}
            phone={phone}
            fitKey={String(sheet)}
          />
        )}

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
            previewExtras={selectedCardId && cards.some((c) => c.id === selectedCardId) && (
              <CardInfo
                project={history.present}
                card={cards.find((c) => c.id === selectedCardId)!}
                onKeyword={openKeyword}
                onChangeNote={changeNote}
                onOpenTarget={openTarget}
                onNewNote={(about) => setNoteDialog({ about })}
              />
            )}
          />
        )}

        {mode === 'rules' && (
          <RulesView
            project={history.present}
            onChange={changeProject}
            page={rulesPage}
            onPage={(page) => {
              setRulesPage(page)
              showSheet(null)
            }}
            onOpenTarget={openTarget}
            onNewNote={(about) => setNoteDialog({ about })}
          />
        )}

        {mode === 'table' && (
          <TableView
            project={history.present}
            onChange={changeProject}
            assetsById={assetsById}
            onEditCard={(id) => openTarget({ kind: 'card', id })}
          />
        )}

        {mode === 'game' && (
          <GameView project={history.present} onChange={changeProject} onOpenTable={() => setMode('table')} />
        )}

        {mode === 'design' && (
          <>
            <aside className="panel panel-left">
              <div className="tabs left-tabs" role="tablist">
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
                  onEditDesign={editDesign}
                  onSetCode={setAssetCode}
                  onCredit={setCreditAsset}
                  onShowCredits={() => setShowCredits(true)}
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
                template={previewCard ? applyCard(template, previewCard) : template}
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

            {!phone && <div className="floating-toolbar">{designToolbar}</div>}

            {!phone && (
              <CardStrip
                template={template}
                cards={cards}
                previewId={previewCard?.id ?? null}
                onPreview={setPreviewCardId}
                onEditCard={(id) => {
                  setSelectedCardId(id)
                  setMode('cards')
                }}
              />
            )}

            <aside className="panel panel-right">
              {previewCard && selected?.field && (
                <p className="hint preview-hint">
                  The canvas shows this card's own {selected.type === 'image' ? 'picture' : 'text'}. Changes here go
                  to the template; use <strong>Edit card</strong> in the card strip to change the card.
                </p>
              )}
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

        {/* The bar along the bottom on phones (hidden on bigger screens). */}
        <nav className="phone-nav" aria-label="Panels">
          {phoneNavItems(mode).map((item) => {
            const active = item.sheet === sheet && (item.leftTab === undefined || item.leftTab === leftTab)
            return (
              <button key={item.label} type="button" aria-pressed={active}
                onClick={() => {
                  if (item.leftTab) setLeftTab(item.leftTab)
                  // Tapping the button that's already on puts the panel away.
                  showSheet(active ? null : item.sheet)
                }}>
                <span className="phone-nav-icon" aria-hidden>{item.icon}</span>
                {item.label}
                {item.label === 'Properties' && mode === 'design' && selected && <span className="phone-nav-dot" aria-label="(selected)" />}
              </button>
            )
          })}
        </nav>
      </div>
    </AssetsContext.Provider>
  )
}

type PhoneNavItem = { label: string; icon: string; sheet: Sheet; leftTab?: LeftTab }

// The buttons in the bottom bar on phones, for each tab of the app.
function phoneNavItems(mode: Mode): PhoneNavItem[] {
  if (mode === 'cards') {
    return [
      { label: 'Table', icon: '▦', sheet: null },
      { label: 'Preview & export', icon: '▭', sheet: 'right' },
    ]
  }
  if (mode === 'rules') {
    return [
      { label: 'Sections', icon: '☰', sheet: 'left' },
      { label: 'Rules', icon: '§', sheet: null },
      { label: 'Notes', icon: '✎', sheet: 'right' },
    ]
  }
  if (mode === 'game') {
    return [
      { label: 'Pages', icon: '☰', sheet: 'left' },
      { label: 'Game', icon: '⚙', sheet: null },
    ]
  }
  if (mode === 'table') {
    return [
      { label: 'Decks & zones', icon: '☰', sheet: 'left' },
      { label: 'Table', icon: '▦', sheet: null },
      { label: 'Card', icon: '▭', sheet: 'right' },
    ]
  }
  if (mode === 'assets') {
    return [
      { label: 'Canvas', icon: '▢', sheet: null },
      { label: 'Designs & layers', icon: '☰', sheet: 'left' },
      { label: 'Properties', icon: '⚙', sheet: 'right' },
    ]
  }
  return [
    { label: 'Card', icon: '▢', sheet: null },
    { label: 'Layers', icon: '☰', sheet: 'left', leftTab: 'layers' },
    { label: 'Assets', icon: '🖼', sheet: 'left', leftTab: 'assets' },
    { label: 'Fields', icon: '✎', sheet: 'left', leftTab: 'fields' },
    { label: 'Properties', icon: '⚙', sheet: 'right' },
  ]
}

// Adds assets from `extra` that aren't already in `current`.
function mergeAssets(current: Asset[], extra: Asset[]) {
  const known = new Set(current.map((a) => a.id))
  return [...extra.filter((a) => !known.has(a.id)), ...current]
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export default App
