import { motion, useInView, useReducedMotion } from 'framer-motion'
import { Children, useRef, type ReactNode } from 'react'
import { ease, inViewMargin } from './eases'

type Trigger = 'mount' | 'view'

function usePlay<T extends Element>(trigger: Trigger, startPct: number) {
  const ref = useRef<T>(null)
  const seen = useInView(ref, { once: true, margin: inViewMargin(startPct) })
  return { ref, play: trigger === 'mount' || seen, reduce: !!useReducedMotion() }
}

// Each child sits in an overflow-hidden slot and slides up from 100% below it.
// Used for the client-logo row. Defaults: 0.6s, 0.08s apart, power2.out, top 80%.
export function SlideUpList({
  children,
  className,
  itemClassName,
  trigger = 'view',
  duration = 0.6,
  stagger = 0.08,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  itemClassName?: string
  trigger?: Trigger
  duration?: number
  stagger?: number
  delay?: number
}) {
  const { ref, play, reduce } = usePlay<HTMLUListElement>(trigger, 80)
  return (
    <ul ref={ref} className={className}>
      {Children.toArray(children).map((child, i) => (
        <li key={i} className={itemClassName} style={{ overflow: 'hidden' }}>
          <motion.span
            style={{ display: 'block' }}
            initial={{ y: reduce ? '0%' : '100%' }}
            animate={play ? { y: '0%' } : undefined}
            transition={{ duration: reduce ? 0 : duration, delay: delay + i * stagger, ease: ease.power2Out }}
          >
            {child}
          </motion.span>
        </li>
      ))}
    </ul>
  )
}

// Children fade in and rise (y 20 -> 0), 0.06s apart. Used for feature/FAQ lists.
export function FadeUpStagger({
  children,
  className,
  trigger = 'view',
  y = 20,
  duration = 0.6,
  stagger = 0.06,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  trigger?: Trigger
  y?: number
  duration?: number
  stagger?: number
  delay?: number
}) {
  const { ref, play, reduce } = usePlay<HTMLDivElement>(trigger, 85)
  return (
    <div ref={ref} className={className}>
      {Children.toArray(children).map((child, i) => (
        <motion.div
          key={i}
          initial={reduce ? false : { opacity: 0, y }}
          animate={play ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: reduce ? 0 : duration, delay: delay + i * stagger, ease: ease.expoOut }}
        >
          {child}
        </motion.div>
      ))}
    </div>
  )
}
