import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import { ease } from './eases'

// Button/link label that rolls up on hover: the text slides out the top while
// an identical copy slides in from below. Put it inside any button or link.
// `active` holds the rolled state (e.g. current nav item).
export function RollLabel({ children, active = false }: { children: ReactNode; active?: boolean }) {
  const reduce = useReducedMotion()
  const t = { duration: reduce ? 0 : 0.5, ease: ease.expoOut }
  const roll = { rest: { y: '0%' }, hover: { y: '-100%' } }
  return (
    <motion.span
      initial="rest"
      animate={active ? 'hover' : 'rest'}
      whileHover="hover"
      whileFocus="hover"
      style={{ position: 'relative', display: 'block', overflow: 'hidden' }}
    >
      <motion.span variants={roll} transition={t} style={{ display: 'block' }}>
        {children}
      </motion.span>
      <motion.span
        aria-hidden
        variants={roll}
        transition={t}
        style={{ position: 'absolute', left: 0, top: '100%', width: '100%', display: 'block' }}
      >
        {children}
      </motion.span>
    </motion.span>
  )
}
