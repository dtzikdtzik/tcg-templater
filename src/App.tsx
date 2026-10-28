import { useCallback, useEffect, useRef, useState } from 'react'
import { ACTUAL_SIZE_PX_PER_MM, CARD_HEIGHT_MM, CARD_WIDTH_MM } from './editor/card'
import { CardCanvas } from './editor/CardCanvas'
import { blankTemplate, createElement, duplicateElement, starterTemplate } from './editor/elements'
import { useHistory } from './editor/history'
import {
  downloadTemplate,
  loadSavedTemplate,
  parseTemplate,
  pickFile,
  readImageFile,
  saveTemplate,
} from './editor/storage'
import type { CardElement, ElementType, Template } from './editor/types'
import { LayersPanel } from './panels/LayersPanel'
import { PropertiesPanel } from './panels/PropertiesPanel'
import { Toolbar } from './panels/Toolbar'
import './App.css'

const MIN_ZOOM = 2
const MAX_ZOOM = 24

// The editor screen. It owns the template data and passes pieces of it,
// plus functions to change it, down to the toolbar, panels and canvas.
function App() {
  const history = useHistory<Template>(() => loadSavedTemplate() ?? starterTemplate())
  const template = history.present
  const { change } = history

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pixelsPerMm, setPixelsPerMm] = useState(6)
  const [showGrid, setShowGrid] = useState(true)
  const [snap, setSnap] = useState(true)
  const [gridStep, setGridStep] = useState(1)
  const [saveFailed, setSaveFailed] = useState(false)
  const workspaceRef = useRef<HTMLElement>(null)

  const selected = template.elements.find((el) => el.id === selectedId)

  // Autosave: shortly after the template stops changing, write it to browser
  // storage. Waiting a moment avoids re-saving on every single keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setSaveFailed(!saveTemplate(template)), 300)
    return () => clearTimeout(timer)
  }, [template])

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

  async function addElement(type: ElementType) {
    const el = createElement(type, template.elements)
    if (el.type === 'image') {
      const image = await chooseImage()
      if (!image) return
      Object.assign(el, image)
    }
    change((t) => ({ ...t, elements: [...t.elements, el] }))
    setSelectedId(el.id)
  }

  // Asks for an image file and sizes it to fit inside 40 × 40 mm, keeping its shape.
  async function chooseImage() {
    const file = await pickFile('image/*')
    if (!file) return null
    const { src, width, height } = await readImageFile(file)
    const scale = Math.min(40 / width, 40 / height)
    return { src, width: round(width * scale), height: round(height * scale) }
  }

  async function replaceImage() {
    if (!selected || selected.type !== 'image') return
    const image = await chooseImage()
    if (image) updateElement(selected.id, image)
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

  function newTemplate() {
    if (!confirm('Start a new, empty template? (You can undo this.)')) return
    change(() => blankTemplate())
    setSelectedId(null)
  }

  async function importTemplate() {
    const file = await pickFile('.json,application/json')
    if (!file) return
    try {
      const loaded = parseTemplate(await file.text())
      change(() => loaded)
      setSelectedId(null)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not open that file.')
    }
  }

  // ----- Keyboard shortcuts -----

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // Don't steal keys while the user is typing in a text box.
      const target = e.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return

      const mod = e.ctrlKey || e.metaKey // Ctrl on Windows/Linux, Cmd on Mac
      const key = e.key.toLowerCase()
      if (mod && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) history.redo()
        else history.undo()
      } else if (mod && key === 'y') {
        e.preventDefault()
        history.redo()
      } else if (mod && key === 'd') {
        e.preventDefault()
        duplicateSelected()
      } else if (key === 'delete' || key === 'backspace') {
        deleteSelected()
      } else if (key === 'escape') {
        setSelectedId(null)
      } else if (selected && !selected.locked && key.startsWith('arrow')) {
        // Arrow keys nudge by 0.5 mm, or by 5 mm with Shift held.
        e.preventDefault()
        const step = e.shiftKey ? 5 : 0.5
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0
        const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0
        updateElement(selected.id, { x: round(selected.x + dx), y: round(selected.y + dy) }, 'nudge')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [history, selected, deleteSelected, duplicateSelected, updateElement])

  return (
    <div className="app">
      <header className="topbar">
        <h1>TCG Templater</h1>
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
          onNew={newTemplate}
          onImport={importTemplate}
          onExport={() => downloadTemplate(template)}
        />
      </header>

      <aside className="panel panel-left">
        <h2>Layers</h2>
        <LayersPanel
          elements={template.elements}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onToggle={toggleFlag}
          onMove={moveLayer}
        />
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
        />
        {saveFailed && (
          <p className="warning">
            Autosave failed, probably because the images are too large for browser storage. Use “Save as file”.
          </p>
        )}
      </main>

      <aside className="panel panel-right">
        <PropertiesPanel
          template={template}
          selected={selected}
          onTemplateChange={(patch, key) => change((t) => ({ ...t, ...patch }), `template:${key}`)}
          onElementChange={(patch, key) => selected && updateElement(selected.id, patch, key)}
          onReplaceImage={replaceImage}
        />
        {selected && (
          <div className="panel-actions">
            <button type="button" onClick={duplicateSelected}>Duplicate</button>
            <button type="button" className="danger" onClick={deleteSelected}>Delete</button>
          </div>
        )}
      </aside>
    </div>
  )
}

function round(value: number) {
  return Number(value.toFixed(2))
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export default App
