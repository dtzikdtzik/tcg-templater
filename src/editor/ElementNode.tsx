import type Konva from 'konva'
import { useContext } from 'react'
import { Ellipse, Group, Image, Line, Rect, Text } from 'react-konva'
import { AssetsContext } from '../library/AssetsContext'
import { assetIdsFor } from '../render/icons'
import { shapesFor } from '../render/shapes'
import { snapTo } from './snap'
import type { CardElement } from './types'
import { useImages } from './useImage'

type Props = {
  element: CardElement
  // False for previews: the element can't be clicked or dragged.
  interactive: boolean
  // False keeps the element clickable but stops it being dragged (used while
  // a drawing tool is in use, so the pen draws instead of moving things).
  movable?: boolean
  // Grid step in mm to snap to while dragging, or null for free movement.
  snapStep: number | null
  onSelect: () => void
  onChange: (patch: Partial<CardElement>) => void
}

// One element on the card. Every element is a Group placed at (x, y) and
// rotated; the actual shape sits inside it at (0, 0). That way all kinds of
// elements can be moved, resized and rotated by the same code.
export function ElementNode({ element: el, interactive, movable = true, snapStep, onSelect, onChange }: Props) {
  function handleDragMove(e: Konva.KonvaEventObject<DragEvent>) {
    const node = e.target
    node.x(snapTo(node.x(), snapStep))
    node.y(snapTo(node.y(), snapStep))
  }

  function handleDragEnd(e: Konva.KonvaEventObject<DragEvent>) {
    onChange({ x: e.target.x(), y: e.target.y() })
  }

  // While resizing, Konva stretches the Group with scaleX/scaleY. When the
  // user lets go, we turn that stretch into a real width/height and reset the
  // scale to 1, so the saved data stays simple.
  function handleTransformEnd(e: Konva.KonvaEventObject<Event>) {
    const node = e.target
    let x = node.x()
    let y = node.y()
    let width = el.width * node.scaleX()
    let height = el.height * node.scaleY()
    const rotation = node.rotation()
    node.scaleX(1)
    node.scaleY(1)
    // Line the edges up exactly with the grid (only when not rotated).
    if (snapStep && rotation % 360 === 0) {
      const right = snapTo(x + width, snapStep)
      const bottom = snapTo(y + height, snapStep)
      x = snapTo(x, snapStep)
      y = snapTo(y, snapStep)
      width = right - x
      height = bottom - y
    }
    onChange({
      x: round(x),
      y: round(y),
      width: round(Math.max(1, width)),
      height: round(Math.max(1, height)),
      rotation: round(rotation),
    })
  }

  return (
    <Group
      id={el.id}
      x={el.x}
      y={el.y}
      rotation={el.rotation}
      visible={!el.hidden}
      listening={interactive && !el.locked}
      draggable={interactive && movable && !el.locked}
      onMouseDown={onSelect}
      onTouchStart={onSelect}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onTransformEnd={handleTransformEnd}
    >
      <Shapes element={el} />
    </Group>
  )
}

function round(value: number) {
  return Number(value.toFixed(2))
}

// Turns the shape descriptions from render/shapes.ts into react-konva components.
function Shapes({ element: el }: { element: CardElement }) {
  const assets = useContext(AssetsContext)
  // The pictures this element needs: its own picture, or the icons in its text.
  const needed = assetIdsFor(el, assets).flatMap((id) => {
    const asset = assets.get(id)
    return asset ? [{ id, src: asset.src }] : []
  })
  const images = useImages(needed)
  return shapesFor(el, { assets, images }, true).map((spec, i) => {
    switch (spec.kind) {
      case 'rect':
        return <Rect key={i} {...spec.attrs} />
      case 'ellipse':
        return <Ellipse key={i} {...spec.attrs} />
      case 'line':
        return <Line key={i} {...spec.attrs} />
      case 'text':
        return <Text key={i} {...spec.attrs} />
      case 'image':
        return <Image key={i} {...spec.attrs} />
    }
  })
}
