import { useRef, useState } from 'react'
import { Line } from 'react-konva'
import type { CanvasTool, Point } from '../editor/CardCanvas'
import { newId } from '../editor/elements'
import type { CardElement, PathElement } from '../editor/types'

// The asset designer's drawing tools:
// - select: the normal mode, for clicking, moving and resizing things.
// - pen: press and drag to draw a line. Each stroke becomes its own element
//   (a "Drawing" in Layers), which you can then move, resize or restyle.
// - eraser: drag over drawings to remove them.
export type DrawMode = 'select' | 'pen' | 'eraser'

// The pen's settings, used for the next stroke you draw.
export type Pen = {
  color: string
  // Line thickness, in mm.
  size: number
  // 0 keeps every wobble; 1 rounds the line off a lot.
  smoothing: number
  // Joins the end of each stroke back to its start, and fills it in.
  closed: boolean
  fill: string
}

export const DEFAULT_PEN: Pen = { color: '#1f1d1a', size: 0.5, smoothing: 0.5, closed: false, fill: '#e8c15a' }

type Options = {
  mode: DrawMode
  pen: Pen
  pixelsPerMm: number
  elements: CardElement[]
  // A stroke was finished: add this element.
  onStroke: (el: PathElement) => void
  // The eraser touched these drawings. `gesture` is the same for one
  // press-drag-release, so the whole drag can be a single undo step.
  onErase: (id: string, gesture: number) => void
}

// Returns the canvas tool for the current mode, or undefined in select mode
// (so the canvas behaves as usual).
export function useDrawTool({ mode, pen, pixelsPerMm, elements, onStroke, onErase }: Options): CanvasTool | undefined {
  // The stroke being drawn right now, as a flat list of mm [x1, y1, x2, y2, ...].
  const [points, setPoints] = useState<number[] | null>(null)
  const start = useRef<Point | null>(null)
  const gesture = useRef(0)

  if (mode === 'select') return undefined

  function erase(id: string | null) {
    const el = elements.find((e) => e.id === id)
    if (el?.type === 'path') onErase(el.id, gesture.current)
  }

  if (mode === 'eraser') {
    return {
      cursor: 'cell',
      onDown: (_at, id) => {
        gesture.current++
        erase(id)
      },
      onMove: (_at, id) => erase(id),
      onUp: () => {},
    }
  }

  // Points closer together than about 2 screen pixels add nothing but size.
  const minGap = 2 / pixelsPerMm

  return {
    cursor: 'crosshair',
    onDown: (at) => {
      start.current = at
      setPoints([at.x, at.y])
    },
    onMove: (at, _id, shift) => {
      if (shift && start.current) {
        // Holding Shift draws a straight line from where you started.
        setPoints([start.current.x, start.current.y, at.x, at.y])
        return
      }
      setPoints((current) => {
        if (!current) return current
        const lastX = current[current.length - 2]
        const lastY = current[current.length - 1]
        if (Math.hypot(at.x - lastX, at.y - lastY) < minGap) return current
        return [...current, at.x, at.y]
      })
    },
    onUp: () => {
      if (points) onStroke(pathFromPoints(points, pen, elements))
      setPoints(null)
      start.current = null
    },
    preview: points && (
      <Line
        points={points.length === 2 ? [...points, ...points] : points}
        stroke={pen.color}
        strokeWidth={pen.size}
        tension={pen.smoothing}
        closed={pen.closed}
        fill={pen.closed ? pen.fill : undefined}
        lineCap="round"
        lineJoin="round"
        listening={false}
      />
    ),
  }
}

// Turns a stroke (points in mm) into a Drawing element. The element's box is
// the smallest rectangle around the points, and the points are stored as
// fractions of that box, so resizing the box later stretches the drawing.
export function pathFromPoints(pointsMm: number[], pen: Pen, existing: CardElement[]): PathElement {
  // A single click makes a dot: a line from the point to itself.
  const pts = pointsMm.length === 2 ? [...pointsMm, ...pointsMm] : pointsMm
  const xs = pts.filter((_, i) => i % 2 === 0)
  const ys = pts.filter((_, i) => i % 2 === 1)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  const spanX = Math.max(...xs) - x
  const spanY = Math.max(...ys) - y
  const count = existing.filter((el) => el.type === 'path').length + 1
  return {
    id: newId(),
    type: 'path',
    name: `Drawing ${count}`,
    x: round(x),
    y: round(y),
    // A perfectly straight line is 0 wide (or tall). Give it a tiny size so
    // the maths still works; the fractions below are 0 in that direction.
    width: round(Math.max(spanX, 0.01)),
    height: round(Math.max(spanY, 0.01)),
    rotation: 0,
    hidden: false,
    locked: false,
    points: pts.map((v, i) => {
      const span = i % 2 === 0 ? spanX : spanY
      const origin = i % 2 === 0 ? x : y
      return span ? Number(((v - origin) / span).toFixed(4)) : 0
    }),
    stroke: pen.color,
    strokeWidth: pen.size,
    smoothing: pen.smoothing,
    closed: pen.closed,
    fill: pen.fill,
  }
}

function round(value: number) {
  return Number(value.toFixed(2))
}
