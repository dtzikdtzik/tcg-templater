import { Layer, Rect, Stage, Text } from 'react-konva'
import { CARD_CORNER_RADIUS_MM, CARD_HEIGHT_MM, CARD_WIDTH_MM } from './card'

type Props = {
  // How many screen pixels one millimetre takes up. Changing this is "zoom".
  pixelsPerMm: number
}

// The drawing surface. Konva draws shapes onto an HTML <canvas>:
//   Stage = the whole canvas, Layer = a sheet on it, Rect/Text = shapes.
export function CardCanvas({ pixelsPerMm }: Props) {
  const width = CARD_WIDTH_MM * pixelsPerMm
  const height = CARD_HEIGHT_MM * pixelsPerMm

  return (
    <Stage width={width} height={height}>
      <Layer>
        {/* The blank card itself. */}
        <Rect
          width={width}
          height={height}
          cornerRadius={CARD_CORNER_RADIUS_MM * pixelsPerMm}
          fill="#ffffff"
          stroke="#c9c4ba"
          strokeWidth={1}
        />
        <Text
          text={`${CARD_WIDTH_MM} × ${CARD_HEIGHT_MM} mm`}
          width={width}
          y={height / 2 - 8}
          align="center"
          fontSize={14}
          fill="#9a948a"
        />
      </Layer>
    </Stage>
  )
}
