import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { useRef, useState, type ReactNode } from 'react'
import { ease } from './eases'

// Testimonial-style rotator: a ring draws around the dot over `seconds`
// (linear), and when it closes the next item swaps in. The old caption lifts
// out (y -8, 0.25s), the new one rises in (y 8 -> 0, 0.5s, 0.125s late).
// Pauses off-screen. With reduced motion it never auto-advances.
export function AutoRotator({ items, seconds = 6 }: { items: ReactNode[]; seconds?: number }) {
  const [i, setI] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const visible = useInView(ref)
  const reduce = useReducedMotion()
  const next = () => setI((v) => (v + 1) % items.length)

  return (
    <div ref={ref}>
      <div style={{ display: 'grid' }}>
        <AnimatePresence initial={false}>
          <motion.div
            key={i}
            style={{ gridArea: '1 / 1' }}
            initial={{ opacity: 0, y: reduce ? 0 : 8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: reduce ? 0 : 0.5, delay: reduce ? 0 : 0.125, ease: ease.expoOut } }}
            exit={{ opacity: 0, y: reduce ? 0 : -8, transition: { duration: reduce ? 0 : 0.25, ease: ease.expoOut } }}
          >
            {items[i]}
          </motion.div>
        </AnimatePresence>
      </div>
      <button type="button" onClick={next} aria-label="Next" style={{ background: 'none', border: 0, padding: 0 }}>
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
          <circle cx="14" cy="14" r="12" fill="none" stroke="currentColor" opacity={0.2} strokeWidth="2" />
          {!reduce && (
            <motion.circle
              key={i}
              cx="14"
              cy="14"
              r="12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              transform="rotate(-90 14 14)"
              pathLength={1}
              strokeDasharray="1"
              initial={{ strokeDashoffset: 1 }}
              animate={visible ? { strokeDashoffset: 0 } : undefined}
              transition={{ duration: seconds, ease: 'linear' }}
              onAnimationComplete={next}
            />
          )}
        </svg>
      </button>
    </div>
  )
}
