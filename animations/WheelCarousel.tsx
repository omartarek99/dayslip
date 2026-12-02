import {
  animate,
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
  type PanInfo,
} from 'framer-motion'
import { useRef, useState, type ReactNode } from 'react'
import { ease } from './eases'

type Props = {
  items: ReactNode[]
  cardWidth?: number // px
  radius?: number // px, centre of the wheel to the centre of a card
  aspect?: number // width / height
  seconds?: number // one full turn when spinning on its own
  className?: string
  label?: string
}

// One card on the wheel. It rides the rim but stays upright, like a Ferris-wheel
// car; the card passing the top grows and comes to the front.
function Spoke({ angle, offset, radius, children }: { angle: MotionValue<number>; offset: number; radius: number; children: ReactNode }) {
  const rad = (a: number) => ((a + offset) * Math.PI) / 180
  const x = useTransform(angle, (a) => radius * Math.sin(rad(a)))
  const y = useTransform(angle, (a) => -radius * Math.cos(rad(a)))
  const lift = useTransform(angle, (a) => Math.max(0, Math.cos(rad(a))) ** 3) // 1 at the top, 0 below the axle
  const scale = useTransform(lift, (l) => 0.72 + 0.4 * l)
  const zIndex = useTransform(angle, (a) => Math.round(50 + 50 * Math.cos(rad(a))))
  const opacity = useTransform(angle, (a) => 0.55 + 0.45 * (0.5 + 0.5 * Math.cos(rad(a))))
  return (
    <motion.div style={{ position: 'absolute', inset: 0, x, y, scale, zIndex, opacity }}>{children}</motion.div>
  )
}

// Photos on a wheel seen face-on. It turns on its own; pointer over it or focus
// pauses it, dragging sideways spins it and it settles with a card at the top,
// and the arrow keys step one card. Reduced motion: no auto-spin, instant steps.
export function WheelCarousel({ items, cardWidth = 110, radius = 120, aspect = 0.8, seconds = 40, className, label }: Props) {
  const reduce = useReducedMotion()
  const n = items.length
  const step = 360 / n
  const height = cardWidth / aspect
  const angle = useMotionValue(0)
  const [paused, setPaused] = useState(false)
  const busy = useRef(false)

  useAnimationFrame((_, delta) => {
    if (reduce || paused || busy.current) return
    angle.set(angle.get() + (delta / 1000) * (360 / seconds))
  })

  // Rest with a card exactly at the top
  const settle = (to: number) =>
    animate(angle, Math.round(to / step) * step, {
      duration: reduce ? 0 : 0.7,
      ease: ease.drift,
      onComplete: () => (busy.current = false),
    })
  const onPan = (_: unknown, info: PanInfo) => {
    busy.current = true
    angle.set(angle.get() + info.delta.x * 0.45)
  }
  const onPanEnd = (_: unknown, info: PanInfo) => settle(angle.get() + info.velocity.x * 0.06)
  const stepBy = (d: number) => {
    busy.current = true
    settle(angle.get() - d * step)
  }

  const size = 2 * radius + cardWidth * 1.2
  return (
    <motion.div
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
      onPan={onPan}
      onPanEnd={onPanEnd}
      style={{ position: 'relative', height: size, touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' }}
    >
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: cardWidth,
          height,
          marginLeft: -cardWidth / 2,
          marginTop: -height / 2,
        }}
      >
        {items.map((item, i) => (
          // Cards run clockwise from the top; dragging right turns the wheel the same way
          <Spoke key={i} angle={angle} offset={i * step} radius={radius}>
            {item}
          </Spoke>
        ))}
      </div>
    </motion.div>
  )
}
