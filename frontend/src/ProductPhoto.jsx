import { driftIndex, frames } from './driftModels'

// A nested viewport clips adjacent shoes even in a square product card.
export default function ProductPhoto({ src, alt, onError, ...props }) {
  const frame = frames[driftIndex(src)]
  if (!frame) return <img src={src} alt={alt} onError={onError} {...props} />
  const { sheet, w, h, x, y, width, height } = frame
  return (
    <svg className="drift-photo" viewBox={`0 0 ${width} ${height}`}
      role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={!alt}>
      <svg width={width} height={height} overflow="hidden">
        <image href={`${import.meta.env.BASE_URL}drift-${sheet}.webp`} width={w} height={h}
          x={-x} y={-y} preserveAspectRatio="none" onError={onError} />
      </svg>
    </svg>
  )
}
