import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useId, useState, type ReactNode } from 'react'
import { ease } from './eases'
import { LineMaskReveal } from './LineMaskReveal'

// FAQ row: the panel opens to its height, the "+" turns 135deg into an "x",
// and the answer's lines rise out of masks (0.6s, 0.06s apart, expo.out)
// once the panel has started opening.
export function AccordionItem({ question, answer }: { question: ReactNode; answer: string }) {
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()
  const id = useId()
  const t = (duration: number) => ({ duration: reduce ? 0 : duration, ease: ease.punch })

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}
      >
        {question}
        <motion.span aria-hidden animate={{ rotate: open ? 135 : 0 }} transition={t(0.5)} style={{ display: 'inline-block' }}>
          +
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            transition={t(0.6)}
            style={{ overflow: 'hidden' }}
          >
            <LineMaskReveal text={answer} trigger="mount" delay={0.18} stagger={0.06} curve="expoOut" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
