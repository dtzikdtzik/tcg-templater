import type { ElementType } from '../editor/types'

type Props = {
  onAdd: (type: ElementType) => void
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
  zoomPercent: number
  onZoom: (direction: 'in' | 'out' | 'fit') => void
  showGrid: boolean
  onShowGrid: (v: boolean) => void
  snap: boolean
  onSnap: (v: boolean) => void
  gridStep: number
  onGridStep: (v: number) => void
}

const GRID_STEPS = [0.5, 1, 2, 5]

export function Toolbar(p: Props) {
  return (
    <div className="toolbar">
      <div className="tool-group">
        <button type="button" onClick={() => p.onAdd('text')}>+ Text</button>
        <button type="button" onClick={() => p.onAdd('rect')}>+ Rectangle</button>
        <button type="button" onClick={() => p.onAdd('ellipse')}>+ Ellipse</button>
        <button type="button" onClick={() => p.onAdd('polygon')} title="Triangles, hexagons, stars...">+ Polygon</button>
        <button type="button" onClick={() => p.onAdd('image')}
          title="An empty picture box. Pick a picture for it in Properties, or leave it empty for now.">+ Image</button>
      </div>

      <div className="tool-group">
        <button type="button" onClick={p.onUndo} disabled={!p.canUndo} title="Undo (Ctrl+Z)">↶</button>
        <button type="button" onClick={p.onRedo} disabled={!p.canRedo} title="Redo (Ctrl+Shift+Z)">↷</button>
      </div>

      <div className="tool-group">
        <button type="button" onClick={() => p.onZoom('out')} title="Zoom out">−</button>
        <span className="zoom-label">{p.zoomPercent}%</span>
        <button type="button" onClick={() => p.onZoom('in')} title="Zoom in">+</button>
        <button type="button" onClick={() => p.onZoom('fit')}>Fit</button>
      </div>

      <div className="tool-group">
        <label className="toggle">
          <input type="checkbox" checked={p.showGrid} onChange={(e) => p.onShowGrid(e.target.checked)} /> Grid
        </label>
        <label className="toggle">
          <input type="checkbox" checked={p.snap} onChange={(e) => p.onSnap(e.target.checked)} /> Snap
        </label>
        <select value={p.gridStep} onChange={(e) => p.onGridStep(Number(e.target.value))} title="Grid size">
          {GRID_STEPS.map((s) => (
            <option key={s} value={s}>{s} mm</option>
          ))}
        </select>
      </div>

    </div>
  )
}
