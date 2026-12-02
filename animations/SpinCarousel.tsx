import {
  animate,
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from 'framer-motion'
import { useRef, useState, type ReactNode } from 'react'
import { ease } from './eases'

type Props = {
  items: ReactNode[]
  cardWidth?: number // px
  aspect?: number // width / height
  seconds?: number // one full turn when spinning on its own
  className?: string
  label?: string
}

// A ring of cards turning in 3D. It spins slowly on its own; pointer over it or
// focus pauses it, dragging spins it (with a little coast after you let go), and
// the arrow keys step one card. Reduced motion: no auto-spin, steps are instant.
export function SpinCarousel({ items, cardWidth = 160, aspect = 0.8, seconds = 30, className, label }: Props) {
  const reduce = useReducedMotion()
  const n = items.length
  const step = 360 / n
  const height = cardWidth / aspect
  // Distance from the centre so neighbouring cards just touch, plus a gap
  const radius = Math.round(cardWidth / 2 / Math.tan(Math.PI / Math.max(n, 3))) + 20
  const angle = useMotionValue(0)
  const ring = useTransform(angle, (a) => `translateZ(${-radius}px) rotateY(${a}deg)`)
  const [paused, setPaused] = useState(false)
  const busy = useRef(false) // dragging or coasting

  useAnimationFrame((_, delta) => {
    if (reduce || paused || busy.current) return
    angle.set(angle.get() - (delta / 1000) * (360 / seconds))
  })

  const settle = (to: number) =>
    animate(angle, to, { duration: reduce ? 0 : 0.6, ease: ease.drift, onComplete: () => (busy.current = false) })
  const onPan = (_: unknown, info: PanInfo) => {
    busy.current = true
    angle.set(angle.get() + info.delta.x * 0.35)
  }
  // Coast in the drag direction, then come to rest square on the nearest card
  const onPanEnd = (_: unknown, info: PanInfo) =>
    settle(Math.round((angle.get() + info.velocity.x * 0.08) / step) * step)
  const stepBy = (d: number) => {
    busy.current = true
    settle(Math.round(angle.get() / step) * step - d * step)
  }

  return (
    <div
      className={className}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => (e.key === 'ArrowRight' ? stepBy(1) : e.key === 'ArrowLeft' ? stepBy(-1) : undefined)}
      style={{ perspective: 1100, height: height + 40, overflow: 'hidden', touchAction: 'pan-y', userSelect: 'none' }}
    >
      <motion.div
        onPan={onPan}
        onPanEnd={onPanEnd}
        style={{
          position: 'relative',
          width: cardWidth,
          height,
          margin: '20px auto 0',
          transformStyle: 'preserve-3d',
          transform: ring,
          cursor: 'grab',
        }}
      >
        {items.map((item, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              inset: 0,
              transform: `rotateY(${i * step}deg) translateZ(${radius}px)`,
              backfaceVisibility: 'hidden',
            }}
          >
            {item}
          </div>
        ))}
      </motion.div>
    </div>
  )
}
