import type Konva from 'konva'
import { type DragEvent, type ReactNode, useEffect, useRef } from 'react'
import { Group, Layer, Line, Rect, Stage, Transformer } from 'react-konva'
import { useMediaQuery } from '../mobile'
import { CARD_CORNER_RADIUS_MM, cardSize, SAFE_MARGIN_MM } from './card'
import { ElementNode } from './ElementNode'
import { snapTo } from './snap'
import type { CardElement, Template } from './types'

// Empty space around the card, in mm, so handles near the edge stay reachable.
const PADDING_MM = 8

// The drawing area. Normally a card; the asset designer passes its own size.
export type CanvasArea = {
  width: number
  height: number
  cornerRadius: number
  // Show the dashed print-safe area (only makes sense for cards).
  safeArea: boolean
}

// The card itself, portrait or landscape.
function cardArea(template: { landscape?: boolean }): CanvasArea {
  return { ...cardSize(template), cornerRadius: CARD_CORNER_RADIUS_MM, safeArea: true }
}

export type Point = { x: number; y: number }

// A tool that takes over the mouse, like the asset designer's pen. While one
// is active, pressing and dragging on the canvas goes to the tool instead of
// selecting and moving elements. Positions are in mm from the top-left corner.
export type CanvasTool = {
  // The mouse pointer's look, e.g. 'crosshair'.
  cursor: string
  // `elementId` is the element under the pointer, if any. `shift` says
  // whether Shift is held.
  onDown: (at: Point, elementId: string | null, shift: boolean) => void
  // Only called while the mouse button is held down.
  onMove: (at: Point, elementId: string | null, shift: boolean) => void
  onUp: () => void
  // Extra shapes to show on top, like the line being drawn right now.
  preview?: ReactNode
}

type Props = {
  // An empty background ('') is see-through, shown as a checkerboard.
  template: Pick<Template, 'background' | 'elements' | 'landscape'>
  area?: CanvasArea
  pixelsPerMm: number
  // A read-only canvas just shows the card: no selecting, dragging or grid.
  readOnly?: boolean
  selectedId?: string | null
  showGrid?: boolean
  gridStep?: number
  snap?: boolean
  onSelect?: (id: string | null) => void
  onChange?: (id: string, patch: Partial<CardElement>) => void
  // Something (an asset, or files) was dropped on the card at this point, in mm.
  onDrop?: (data: DataTransfer, at: { x: number; y: number }) => void
  tool?: CanvasTool
  // Empty space around the card in mm. Small previews (like the card strip)
  // use 0, so the card fills the whole picture.
  paddingMm?: number
}

const ignore = () => {}

// The drawing surface. Konva draws shapes onto an HTML <canvas>:
//   Stage = the whole canvas, Layer = a sheet on it, Rect/Text = shapes.
//
// The trick that keeps everything in millimetres: the Stage is *scaled* by
// pixelsPerMm. So inside it, "1" means 1 mm, and zooming is just a new scale.
export function CardCanvas(props: Props) {
  const { template, pixelsPerMm, readOnly = false, selectedId = null, showGrid = false, gridStep = 1, snap = false } = props
  const { onSelect = ignore, onChange = ignore, onDrop = ignore, area = cardArea(props.template), tool, paddingMm = PADDING_MM } = props
  const { width, height, cornerRadius } = area
  const stageRef = useRef<Konva.Stage>(null)
  const transformerRef = useRef<Konva.Transformer>(null)
  const snapStep = snap ? gridStep : null
  const selected = template.elements.find((el) => el.id === selectedId)
  // Fingers are bigger than mouse pointers, so touch screens get bigger handles.
  const touch = useMediaQuery('(pointer: coarse)')

  // Attach the resize/rotate handles to whichever element is selected.
  useEffect(() => {
    const transformer = transformerRef.current
    const stage = stageRef.current
    if (!transformer || !stage) return
    const node = selected && !readOnly && !tool && !selected.locked && !selected.hidden
      ? stage.findOne('#' + selected.id) : undefined
    transformer.nodes(node ? [node] : [])
  }, [selected, readOnly, tool])

  // ----- Tools -----

  const pressed = useRef(false)

  // Where the pointer is, in mm, and which element (if any) is under it.
  function toolEvent(e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    const stage = stageRef.current
    const pointer = stage?.getPointerPosition()
    if (!pointer) return null
    const at = { x: pointer.x / pixelsPerMm - paddingMm, y: pointer.y / pixelsPerMm - paddingMm }
    // The shape under the pointer sits inside its element's Group, whose id
    // is the element id. So we look up through the parents for that Group.
    const ids = new Set(template.elements.map((el) => el.id))
    const owner = e.target.findAncestor((node: Konva.Node) => ids.has(node.id()), true)
    return { at, elementId: owner ? owner.id() : null, shift: e.evt.shiftKey }
  }

  // Releasing the mouse anywhere on the page ends the stroke, even outside the canvas.
  useEffect(() => {
    if (!tool) return
    const up = () => {
      if (!pressed.current) return
      pressed.current = false
      tool.onUp()
    }
    window.addEventListener('mouseup', up)
    window.addEventListener('touchend', up)
    return () => {
      window.removeEventListener('mouseup', up)
      window.removeEventListener('touchend', up)
    }
  }, [tool])

  function handleStageMouseMove(e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    if (!tool || !pressed.current) return
    const ev = toolEvent(e)
    if (ev) tool.onMove(ev.at, ev.elementId, ev.shift)
  }

  // Clicking empty space (or the card background) clears the selection.
  function handleStageMouseDown(e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    if (tool) {
      const ev = toolEvent(e)
      if (!ev) return
      pressed.current = true
      tool.onDown(ev.at, ev.elementId, ev.shift)
      return
    }
    const target = e.target
    if (target === target.getStage() || target.name() === 'card-background') onSelect(null)
  }

  // Snap the corner handles to the grid while resizing. Konva gives us the
  // handle's position in screen pixels, so convert to card mm and back.
  function snapAnchor(_old: Konva.Vector2d, pos: Konva.Vector2d): Konva.Vector2d {
    if (!snapStep || (selected && selected.rotation % 360 !== 0)) return pos
    const toMm = (px: number) => px / pixelsPerMm - paddingMm
    const toPx = (mm: number) => (mm + paddingMm) * pixelsPerMm
    return { x: toPx(snapTo(toMm(pos.x), snapStep)), y: toPx(snapTo(toMm(pos.y), snapStep)) }
  }

  // Dropping uses the browser's own drag-and-drop, which knows nothing about
  // Konva. So we ask the stage where the mouse is, and convert that to card mm.
  function handleDrop(e: DragEvent) {
    e.preventDefault()
    const stage = stageRef.current
    if (!stage) return
    stage.setPointersPositions(e.nativeEvent)
    const pointer = stage.getPointerPosition()
    if (!pointer) return
    onDrop(e.dataTransfer, { x: pointer.x / pixelsPerMm - paddingMm, y: pointer.y / pixelsPerMm - paddingMm })
  }

  const stageWidthMm = width + paddingMm * 2
  const stageHeightMm = height + paddingMm * 2

  return (
    <div onDragOver={(e) => e.preventDefault()} onDrop={handleDrop} style={tool && { cursor: tool.cursor }}>
      <Stage
        ref={stageRef}
        width={stageWidthMm * pixelsPerMm}
        height={stageHeightMm * pixelsPerMm}
        scaleX={pixelsPerMm}
        scaleY={pixelsPerMm}
        onMouseDown={handleStageMouseDown}
        onTouchStart={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onTouchMove={handleStageMouseMove}
      >
        <Layer>
          <Group x={paddingMm} y={paddingMm}>
            {/* Shadow and background of the card itself. */}
            <Rect
              name="card-background"
              width={width}
              height={height}
              cornerRadius={cornerRadius}
              fill={template.background || '#ffffff'}
              shadowColor="black"
              shadowOpacity={0.2}
              shadowBlur={3}
              shadowOffsetY={0.5}
            />
            {!template.background && <Checkerboard width={width} height={height} />}
            {/* Elements are clipped to the card's rounded shape, like when it's cut. */}
            <Group clipFunc={(ctx) => roundedRectPath(ctx, width, height, cornerRadius)}>
              {template.elements.map((el) => (
                <ElementNode
                  key={el.id}
                  element={el}
                  interactive={!readOnly}
                  movable={!tool}
                  snapStep={snapStep}
                  onSelect={() => !tool && onSelect(el.id)}
                  onChange={(patch) => onChange(el.id, patch)}
                />
              ))}
              {tool?.preview}
            </Group>
            {showGrid && !readOnly && <Guides area={area} gridStep={gridStep} pixelsPerMm={pixelsPerMm} />}
          </Group>
          <Transformer
            ref={transformerRef}
            rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
            anchorDragBoundFunc={snapAnchor}
            flipEnabled={false}
            ignoreStroke
            borderStroke="#2f7de1"
            anchorStroke="#2f7de1"
            anchorSize={touch ? 18 : 8}
            rotateAnchorOffset={touch ? 36 : 30}
          />
        </Layer>
      </Stage>
    </div>
  )
}

function roundedRectPath(ctx: Konva.Context, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(r, 0)
  ctx.arcTo(w, 0, w, h, r)
  ctx.arcTo(w, h, 0, h, r)
  ctx.arcTo(0, h, 0, 0, r)
  ctx.arcTo(0, 0, w, 0, r)
  ctx.closePath()
}

// The grid lines and the dashed print-safe area. `listening={false}` means
// they ignore the mouse, so clicks go through to the elements underneath.
function Guides({ area, gridStep, pixelsPerMm }: { area: CanvasArea; gridStep: number; pixelsPerMm: number }) {
  const { width, height } = area
  const hairline = 1 / pixelsPerMm // one screen pixel, expressed in mm
  const lines = []
  // Skip the grid when lines would be closer than 4 pixels apart.
  if (gridStep * pixelsPerMm >= 4) {
    for (let i = 1; i * gridStep < width; i++) {
      const x = i * gridStep
      lines.push(<Line key={'v' + i} points={[x, 0, x, height]} stroke={gridColor(i)} strokeWidth={hairline} />)
    }
    for (let i = 1; i * gridStep < height; i++) {
      const y = i * gridStep
      lines.push(<Line key={'h' + i} points={[0, y, width, y]} stroke={gridColor(i)} strokeWidth={hairline} />)
    }
  }
  return (
    <Group listening={false}>
      {lines}
      {area.safeArea && (
        <Rect
          x={SAFE_MARGIN_MM}
          y={SAFE_MARGIN_MM}
          width={width - SAFE_MARGIN_MM * 2}
          height={height - SAFE_MARGIN_MM * 2}
          stroke="#e0533d"
          strokeWidth={hairline}
          dash={[1, 1]}
        />
      )}
    </Group>
  )
}

// Grey and white squares: the usual way design apps show "see-through".
// Like the guides, it ignores the mouse and never appears in exports.
function Checkerboard({ width, height }: { width: number; height: number }) {
  const size = Math.max(width, height) / 16
  const squares = []
  for (let row = 0; row * size < height; row++) {
    for (let col = (row % 2); col * size < width; col += 2) {
      squares.push(
        <Rect key={`${row}-${col}`} x={col * size} y={row * size} fill="#e4e4e4"
          width={Math.min(size, width - col * size)} height={Math.min(size, height - row * size)} />,
      )
    }
  }
  return <Group listening={false}>{squares}</Group>
}

// Every fifth line is a little darker, like on graph paper.
function gridColor(index: number) {
  return index % 5 === 0 ? 'rgba(47, 125, 225, 0.45)' : 'rgba(47, 125, 225, 0.12)'
}
