import { motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { ease } from './eases'

// Fixed header that slides up out of view while scrolling down and springs
// back (slight overshoot) on any scroll up. `scrolled` lets you tighten padding
// once the page has left the top.
export function HideOnScrollHeader({
  children,
  className,
  threshold = 80,
}: {
  children: (state: { scrolled: boolean }) => ReactNode
  className?: string
  threshold?: number
}) {
  const { scrollY } = useScroll()
  const reduce = useReducedMotion()
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0
    setScrolled(y > 8)
    setHidden(y > threshold && y > prev)
  })

  return (
    <motion.header
      className={className}
      style={{ position: 'fixed', insetInline: 0, top: 0, zIndex: 50 }}
      animate={{ y: hidden ? '-100%' : '0%' }}
      transition={{ duration: reduce ? 0 : 0.4, ease: ease.backOut }}
    >
      {children({ scrolled })}
    </motion.header>
  )
}
