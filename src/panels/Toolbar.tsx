import type { ElementType } from '../editor/types'
import { withKeys } from '../shortcuts'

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
        <button type="button" onClick={() => p.onAdd('text')} title={withKeys('Add text', 'T')}>+ Text</button>
        <button type="button" onClick={() => p.onAdd('rect')} title={withKeys('Add a rectangle', 'R')}>+ Rectangle</button>
        <button type="button" onClick={() => p.onAdd('ellipse')} title={withKeys('Add an ellipse', 'E')}>+ Ellipse</button>
        <button type="button" onClick={() => p.onAdd('polygon')} title={withKeys('Triangles, hexagons, stars...', 'P')}>+ Polygon</button>
        <button type="button" onClick={() => p.onAdd('image')}
          title={withKeys('An empty picture box. Pick a picture for it in Properties, or leave it empty for now.', 'I')}>+ Image</button>
      </div>

      <div className="tool-group">
        <button type="button" onClick={p.onUndo} disabled={!p.canUndo} title={withKeys('Undo', 'Mod+Z')}>↶</button>
        <button type="button" onClick={p.onRedo} disabled={!p.canRedo} title={withKeys('Redo', 'Mod+Shift+Z')}>↷</button>
      </div>

      <div className="tool-group">
        <button type="button" onClick={() => p.onZoom('out')} title={withKeys('Zoom out', 'Mod+Minus')}>−</button>
        <span className="zoom-label">{p.zoomPercent}%</span>
        <button type="button" onClick={() => p.onZoom('in')} title={withKeys('Zoom in', 'Mod+Plus')}>+</button>
        <button type="button" onClick={() => p.onZoom('fit')} title={withKeys('Zoom to fit', 'Mod+0')}>Fit</button>
      </div>

      <div className="tool-group">
        <label className="toggle" title={withKeys('Show grid', 'G')}>
          <input type="checkbox" checked={p.showGrid} onChange={(e) => p.onShowGrid(e.target.checked)} /> Grid
        </label>
        <label className="toggle" title={withKeys('Snap to grid', 'S')}>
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
