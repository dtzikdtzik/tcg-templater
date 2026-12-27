import { useCallback, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ACTUAL_SIZE_PX_PER_MM, CARD_CORNER_RADIUS_MM } from '../editor/card'
import { CardCanvas, type CanvasArea } from '../editor/CardCanvas'
import { type Clipboard, useEditorShortcuts } from '../editor/editorShortcuts'
import { createElement, createImageElement, duplicateElement } from '../editor/elements'
import type { CardElement, ElementType } from '../editor/types'
import { measureImage, newAssetId } from '../library/storage'
import type { Asset } from '../library/types'
import { ASSET_DRAG_TYPE } from '../panels/AssetGrid'
import { LayersPanel } from '../panels/LayersPanel'
import { PropertiesPanel } from '../panels/PropertiesPanel'
import { Toolbar } from '../panels/Toolbar'
import { downloadBlob } from '../project/storage'
import { canvasToBlob, renderDrawing } from '../render/draw'
import { useFitWhen, usePinchZoom } from '../mobile'
import { withKeys } from '../shortcuts'
import { DesignSettings } from './DesignSettings'
import { DEFAULT_PEN, type DrawMode, type Pen, useDrawTool } from './drawTools'
import { PenSettings } from './PenSettings'
import { DesignsList } from './DesignsList'
import type { AssetDesign } from './types'
import type { DesignsHistory } from './useDesigns'

type Props = {
  designs: DesignsHistory
  // Which design is open, or null to show the list of designs.
  openId: string | null
  onOpen: (id: string | null) => void
  assets: Asset[]
  assetsById: Map<string, Asset>
  // Adds a new picture to the library, or replaces one with the same id.
  onSaveAsset: (asset: Asset) => void
  onUploadFiles: () => Promise<Asset[]>
  // Where in the top bar to put the toolbar (see the note on createPortal below).
  toolbarSlot: HTMLElement | null
  // Copied elements, shared with the template designer.
  clipboard: Clipboard
  onClipboard: (clip: Clipboard) => void
  // On phones: true, and `fitKey` changes whenever a panel slides up or
  // down, so the design can re-fit the space that's left.
  phone: boolean
  fitKey: string
}

type LeftTab = 'designs' | 'layers'

const MIN_ZOOM = 2
const MAX_ZOOM = 60

// The asset designer: draw your own icons, badges and frames out of shapes and
// text, then save them into the asset library to use on card templates.
//
// It reuses the template designer's pieces (canvas, layers, properties,
// toolbar). The difference is what's being edited: a design with its own size
// instead of the card template.
export function AssetDesigner(props: Props) {
  const { designs, openId, onOpen, assets, assetsById, onSaveAsset, onUploadFiles, toolbarSlot, clipboard, onClipboard } =
    props
  const design = designs.present.find((d) => d.id === openId)
  const [leftTab, setLeftTab] = useState<LeftTab>(design ? 'layers' : 'designs')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pixelsPerMm, setPixelsPerMm] = useState(20)
  const [showGrid, setShowGrid] = useState(true)
  const [snap, setSnap] = useState(true)
  const [gridStep, setGridStep] = useState(0.5)
  const [saving, setSaving] = useState(false)
  const [drawMode, setDrawMode] = useState<DrawMode>('select')
  const [pen, setPen] = useState<Pen>(DEFAULT_PEN)
  const workspaceRef = useRef<HTMLElement>(null)
  const selected = design?.elements.find((el) => el.id === selectedId)
  const inLibrary = !!design && assets.some((a) => a.designId === design.id)

  // ----- Changing the open design -----

  const { change } = designs
  // Every edit goes through here. It changes just the open design and marks
  // it as having unsaved changes.
  const changeDesign = useCallback(
    (update: (d: AssetDesign) => AssetDesign, mergeKey?: string) => {
      if (!openId) return
      change(
        (all) => all.map((d) => (d.id === openId ? { ...update(d), unsaved: true } : d)),
        mergeKey && `${openId}:${mergeKey}`,
      )
    },
    [change, openId],
  )

  const changeElements = useCallback(
    (update: (elements: CardElement[]) => CardElement[], mergeKey?: string) =>
      changeDesign((d) => ({ ...d, elements: update(d.elements) }), mergeKey),
    [changeDesign],
  )

  const updateElement = useCallback(
    (id: string, patch: Partial<CardElement>, mergeKey?: string) =>
      changeElements(
        (els) => els.map((el) => (el.id === id ? ({ ...el, ...patch } as CardElement) : el)),
        mergeKey && `${id}:${mergeKey}`,
      ),
    [changeElements],
  )

  // ----- Designs: open, create, copy, delete -----

  function openDesign(id: string | null) {
    onOpen(id)
    setSelectedId(null)
    if (id) setLeftTab('layers')
  }

  function addDesign(newDesign: AssetDesign) {
    change((all) => [newDesign, ...all])
    openDesign(newDesign.id)
    // Start zoomed so the new design fills the screen nicely.
    setTimeout(() => fitZoom(newDesign), 0)
  }

  function deleteDesign(target: AssetDesign) {
    const saved = assets.some((a) => a.designId === target.id)
    const note = saved ? '\n\nIts picture stays in the asset library, but you won’t be able to edit it any more.' : ''
    if (!confirm(`Delete the design “${target.name}”? (You can undo this.)${note}`)) return
    change((all) => all.filter((d) => d.id !== target.id))
    if (target.id === openId) openDesign(null)
  }

  // ----- Adding elements -----

  async function addElement(type: ElementType) {
    if (!design) return
    setDrawMode('select')
    if (type === 'image') {
      const [asset] = await onUploadFiles()
      if (asset) await addPicture(asset)
      return
    }
    const el = createElement(type, design.elements, design)
    changeElements((els) => [...els, el])
    setSelectedId(el.id)
  }

  async function addPicture(asset: Asset, at?: { x: number; y: number }) {
    if (!design) return
    setDrawMode('select')
    const size = await measureImage(asset.src)
    const max = { width: design.width * 0.8, height: design.height * 0.8 }
    const centre = at ?? { x: design.width / 2, y: design.height / 2 }
    const el = createImageElement(design.elements, asset, size, max, centre)
    changeElements((els) => [...els, el])
    setSelectedId(el.id)
  }

  function handleDrop(data: DataTransfer, at: { x: number; y: number }) {
    const asset = assetsById.get(data.getData(ASSET_DRAG_TYPE))
    if (asset) addPicture(asset, at)
  }

  const deleteSelected = useCallback(() => {
    if (!selectedId) return
    changeElements((els) => els.filter((el) => el.id !== selectedId))
    setSelectedId(null)
  }, [changeElements, selectedId])

  const duplicateSelected = useCallback(() => {
    if (!selected) return
    const copy = duplicateElement(selected)
    changeElements((els) => {
      const next = [...els]
      next.splice(els.findIndex((el) => el.id === selected.id) + 1, 0, copy)
      return next
    })
    setSelectedId(copy.id)
  }, [changeElements, selected])

  function moveLayer(id: string, direction: 'up' | 'down') {
    changeElements((els) => {
      const next = [...els]
      const from = next.findIndex((el) => el.id === id)
      const to = direction === 'up' ? from + 1 : from - 1
      if (to < 0 || to >= next.length) return els
      ;[next[from], next[to]] = [next[to], next[from]]
      return next
    })
  }

  function toggleFlag(id: string, key: 'hidden' | 'locked') {
    const el = design?.elements.find((e) => e.id === id)
    if (el) updateElement(id, { [key]: !el[key] })
  }

  // ----- Drawing -----

  function chooseMode(mode: DrawMode) {
    setDrawMode(mode)
    if (mode !== 'select') setSelectedId(null)
  }

  const drawTool = useDrawTool({
    mode: design ? drawMode : 'select',
    pen,
    pixelsPerMm,
    elements: design?.elements ?? [],
    onStroke: (el) => changeElements((els) => [...els, el]),
    onErase: (id, gesture) => changeElements((els) => els.filter((el) => el.id !== id), `erase:${gesture}`),
  })

  // ----- Saving to the library -----

  // Draws the design as a PNG picture and puts it in the asset library. If the
  // design was saved before, the old picture is replaced (same id), so every
  // template and card using it updates too.
  async function saveToLibrary() {
    if (!design) return
    setSaving(true)
    try {
      const canvas = await renderDrawing(design, assetsById, sharpness(design))
      // Reuse the picture's id if this design was saved before.
      const previous = assets.find((a) => a.designId === design.id)
      const assetId = previous?.id ?? newAssetId()
      onSaveAsset({
        id: assetId,
        name: design.name,
        category: design.category,
        src: canvas.toDataURL('image/png'),
        builtIn: false,
        designId: design.id,
        // Drawn by you, unless you said otherwise in its credit.
        credit: previous?.credit ?? { license: 'own' },
      })
      designs.change((all) => all.map((d) => (d.id === design.id ? { ...d, unsaved: false } : d)))
    } finally {
      setSaving(false)
    }
  }

  async function downloadPng() {
    if (!design) return
    const canvas = await renderDrawing(design, assetsById, sharpness(design))
    downloadBlob(await canvasToBlob(canvas), `${design.name || 'design'}.png`)
  }

  // ----- Zoom -----

  function fitZoom(target: AssetDesign | undefined = design) {
    const box = workspaceRef.current?.getBoundingClientRect()
    if (!box || !target) return
    // The canvas adds 8 mm of padding on each side.
    const fit = Math.min(box.width / (target.width + 16), box.height / (target.height + 16)) * 0.9
    setPixelsPerMm(clamp(Math.floor(fit * 10) / 10, MIN_ZOOM, MAX_ZOOM))
  }

  function zoom(direction: 'in' | 'out' | 'fit') {
    if (direction === 'fit') fitZoom()
    else setPixelsPerMm((z) => clamp(direction === 'in' ? z * 1.25 : z / 1.25, MIN_ZOOM, MAX_ZOOM))
  }

  // Phones: pinch to zoom, and re-fit when a panel slides up or down.
  usePinchZoom(workspaceRef, (factor) => setPixelsPerMm((z) => clamp(z * factor, MIN_ZOOM, MAX_ZOOM)))
  useFitWhen(props.phone, `${props.fitKey}:${openId}`, () => fitZoom())

  // ----- Keyboard shortcuts (the same ones as the template designer) -----

  useEditorShortcuts(
    {
      active: !!design,
      elements: design?.elements ?? [],
      selected,
      select: setSelectedId,
      changeElements,
      add: addElement,
      zoom,
      toggleGrid: () => setShowGrid((v) => !v),
      toggleSnap: () => setSnap((v) => !v),
      // Designs are small, so nudges are finer than on cards.
      nudgeSteps: [0.1, 1],
      clipboard,
      setClipboard: onClipboard,
    },
    // Undo and redo use the designs' own history. The drawing tools come
    // first, so Esc leaves the pen before it would clear the selection.
    [
      { group: 'Drawing', label: 'Pen', keys: ['B'], enabled: !!design, run: () => chooseMode('pen') },
      { group: 'Drawing', label: 'Eraser (removes drawings)', keys: ['X'], enabled: !!design,
        run: () => chooseMode('eraser') },
      { group: 'Drawing', label: 'Back to selecting', keys: ['V'], enabled: !!design, run: () => chooseMode('select') },
      { group: 'Drawing', label: 'Back to selecting', keys: ['Escape'], enabled: !!design && drawMode !== 'select',
        run: () => chooseMode('select') },
      { group: 'General', label: 'Undo', keys: ['Mod+Z'], run: designs.undo },
      { group: 'General', label: 'Redo', keys: ['Mod+Shift+Z', 'Mod+Y'], run: designs.redo },
    ],
  )

  const area: CanvasArea | undefined = design && {
    width: design.width,
    height: design.height,
    // Frames get the card's rounded corners and safe area, so you can see
    // how they'll be cut.
    cornerRadius: design.category === 'frames' ? CARD_CORNER_RADIUS_MM : 0,
    safeArea: design.category === 'frames',
  }

  return (
    <>
      {/* createPortal draws the toolbar somewhere else on the page (in the top
          bar, which App owns), while this component still controls it. */}
      {toolbarSlot && design && createPortal(
        <>
        <div className="tool-group draw-modes" role="radiogroup" aria-label="Tool">
          {DRAW_MODES.map(({ mode, label, keys, title }) => (
            <button key={mode} type="button" role="radio" aria-checked={drawMode === mode}
              onClick={() => chooseMode(mode)} title={withKeys(title, keys)}>
              {label}
            </button>
          ))}
        </div>
        <Toolbar
          onAdd={addElement}
          onUndo={designs.undo}
          onRedo={designs.redo}
          canUndo={designs.canUndo}
          canRedo={designs.canRedo}
          zoomPercent={Math.round((pixelsPerMm / ACTUAL_SIZE_PX_PER_MM) * 100)}
          onZoom={zoom}
          showGrid={showGrid}
          onShowGrid={setShowGrid}
          snap={snap}
          onSnap={setSnap}
          gridStep={gridStep}
          onGridStep={setGridStep}
        />
        </>,
        toolbarSlot,
      )}

      <aside className="panel panel-left">
        <div className="tabs" role="tablist">
          {(['designs', 'layers'] as const).map((tab) => (
            <button key={tab} type="button" role="tab" aria-selected={leftTab === tab} onClick={() => setLeftTab(tab)}
              disabled={tab === 'layers' && !design}>
              {tab}
            </button>
          ))}
        </div>
        {leftTab === 'designs' || !design ? (
          <DesignsList
            designs={designs.present}
            openId={openId}
            assetsById={assetsById}
            onOpen={openDesign}
            onAdd={addDesign}
            onDelete={deleteDesign}
          />
        ) : (
          <LayersPanel
            elements={design.elements}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onToggle={toggleFlag}
            onMove={moveLayer}
          />
        )}
      </aside>

      <main className="workspace" ref={workspaceRef}>
        {design && area ? (
          <CardCanvas
            template={design}
            area={area}
            selectedId={selectedId}
            pixelsPerMm={pixelsPerMm}
            showGrid={showGrid}
            gridStep={gridStep}
            snap={snap}
            onSelect={setSelectedId}
            onChange={(id, patch) => updateElement(id, patch)}
            onDrop={handleDrop}
            tool={drawTool}
          />
        ) : (
          <div className="designer-empty">
            <h2>Asset designer</h2>
            <p>
              Draw your own icons, badges and frames out of shapes and text. When you save a design, it appears in
              the asset library, ready to place on your card templates.
            </p>
            <p>
              {props.phone
                ? 'Tap “Designs & layers” below to pick a starting size, or to open one of your designs.'
                : 'Pick a starting size on the left, or open one of your designs.'}
            </p>
          </div>
        )}
      </main>

      <aside className="panel panel-right">
        {design && (
          <div className="design-save">
            <button type="button" className="primary" onClick={saveToLibrary} disabled={saving}>
              {saving ? 'Saving…' : inLibrary ? 'Update in asset library' : 'Save to asset library'}
            </button>
            <p className="hint">{saveStatus(design, assets)}</p>
          </div>
        )}
        {design && drawMode !== 'select' && (
          <PenSettings mode={drawMode} pen={pen} onChange={(patch) => setPen((p) => ({ ...p, ...patch }))} />
        )}
        {design && drawMode === 'select' && !selected && (
          <DesignSettings
            design={design}
            onChange={(patch, key) => changeDesign((d) => ({ ...d, ...patch }), `design:${key}`)}
            onDownload={downloadPng}
          />
        )}
        {design && drawMode === 'select' && selected && (
          <>
            <PropertiesPanel
              template={{ version: 0, name: design.name, background: design.background, elements: design.elements }}
              selected={selected}
              onTemplateChange={() => {}}
              onElementChange={(patch, key) => updateElement(selected.id, patch, key)}
              assets={assets.filter((a) => a.designId !== design.id)}
              onUploadImage={async () => {
                const [asset] = await onUploadFiles()
                if (asset) updateElement(selected.id, { assetId: asset.id })
              }}
              showFields={false}
            />
            <div className="panel-actions">
              <button type="button" onClick={duplicateSelected} title={withKeys('Duplicate', 'Mod+D')}>Duplicate</button>
              <button type="button" className="danger" onClick={deleteSelected} title={withKeys('Delete', 'Delete')}>
                Delete
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  )
}

const DRAW_MODES: { mode: DrawMode; label: string; keys: string; title: string }[] = [
  { mode: 'select', label: '↖ Select', keys: 'V', title: 'Select, move and resize' },
  { mode: 'pen', label: '✎ Pen', keys: 'B', title: 'Draw freehand lines' },
  { mode: 'eraser', label: '⌫ Eraser', keys: 'X', title: 'Remove pen drawings' },
]

function saveStatus(design: AssetDesign, assets: Asset[]) {
  if (!assets.some((a) => a.designId === design.id)) return 'Not in the asset library yet.'
  if (design.unsaved) return 'You have changes that aren’t in the library yet.'
  return 'Up to date in the asset library.'
}

// How many pixels per mm to save at. Print quality (300 dpi) is about 12, but
// a 10 mm icon would then be only 118 pixels wide and look blurry if you
// stretch it on a card, so small designs get extra pixels (at least 512).
function sharpness(design: AssetDesign) {
  return Math.max(300 / 25.4, 512 / Math.max(design.width, design.height))
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}
