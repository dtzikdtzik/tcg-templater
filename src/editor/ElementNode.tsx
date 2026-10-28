import type Konva from 'konva'
import { Ellipse, Group, Image, Rect, Text } from 'react-konva'
import { useAsset } from '../library/AssetsContext'
import { PT_TO_MM } from './card'
import { snapTo } from './snap'
import type { CardElement, ImageElement } from './types'
import { useImage } from './useImage'

type Props = {
  element: CardElement
  // Grid step in mm to snap to while dragging, or null for free movement.
  snapStep: number | null
  onSelect: () => void
  onChange: (patch: Partial<CardElement>) => void
}

// One element on the card. Every element is a Group placed at (x, y) and
// rotated; the actual shape sits inside it at (0, 0). That way all kinds of
// elements can be moved, resized and rotated by the same code.
export function ElementNode({ element: el, snapStep, onSelect, onChange }: Props) {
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
      listening={!el.locked}
      draggable={!el.locked}
      onMouseDown={onSelect}
      onTouchStart={onSelect}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onTransformEnd={handleTransformEnd}
    >
      <Shape element={el} />
    </Group>
  )
}

function round(value: number) {
  return Number(value.toFixed(2))
}

function Shape({ element: el }: { element: CardElement }) {
  switch (el.type) {
    case 'rect':
      return (
        <Rect
          width={el.width}
          height={el.height}
          fill={el.fill}
          stroke={el.stroke}
          strokeWidth={el.strokeWidth}
          cornerRadius={el.cornerRadius}
        />
      )
    case 'ellipse':
      return (
        <Ellipse
          x={el.width / 2}
          y={el.height / 2}
          radiusX={el.width / 2}
          radiusY={el.height / 2}
          fill={el.fill}
          stroke={el.stroke}
          strokeWidth={el.strokeWidth}
        />
      )
    case 'text':
      return (
        <Text
          width={el.width}
          height={el.height}
          text={el.text}
          fontSize={el.fontSize * PT_TO_MM}
          fontFamily={el.fontFamily}
          fontStyle={[el.italic && 'italic', el.bold && 'bold'].filter(Boolean).join(' ') || 'normal'}
          align={el.align}
          fill={el.fill}
        />
      )
    case 'image':
      return <ImageShape element={el} />
  }
}

function ImageShape({ element: el }: { element: ImageElement }) {
  const asset = useAsset(el.assetId)
  const image = useImage(asset?.src ?? '')
  const { width, height } = el
  if (!image) {
    // A labelled placeholder box until a picture is chosen (or while it loads).
    return (
      <Group>
        <Rect width={width} height={height} fill="rgba(228, 224, 216, 0.6)" stroke="#a39d92" strokeWidth={0.3}
          dash={[1, 1]} />
        <Text text={el.field?.name ?? el.name} width={width} height={height} align="center" verticalAlign="middle"
          fontSize={2.5} fill="#6f6a62" />
      </Group>
    )
  }

  // An invisible rectangle the size of the box, so the whole box can be
  // clicked and resized even where the picture doesn't reach.
  const hitBox = <Rect width={width} height={height} fill="rgba(0, 0, 0, 0)" />
  const ratio = image.naturalWidth / image.naturalHeight

  if ((el.fit ?? 'contain') === 'contain') {
    // Shrink the picture until it fits, then centre it in the box.
    const w = Math.min(width, height * ratio)
    const h = w / ratio
    return (
      <Group>
        {hitBox}
        <Image image={image} x={(width - w) / 2} y={(height - h) / 2} width={w} height={h} />
      </Group>
    )
  }

  if (el.fit === 'cover') {
    // Fill the whole box, cutting off ("cropping") what sticks out of the
    // picture's middle. `crop` is measured in the picture's own pixels.
    const boxRatio = width / height
    const cropW = ratio > boxRatio ? image.naturalHeight * boxRatio : image.naturalWidth
    const cropH = ratio > boxRatio ? image.naturalHeight : image.naturalWidth / boxRatio
    const crop = {
      x: (image.naturalWidth - cropW) / 2,
      y: (image.naturalHeight - cropH) / 2,
      width: cropW,
      height: cropH,
    }
    return <Image image={image} crop={crop} width={width} height={height} />
  }

  return <Image image={image} width={width} height={height} />
}
