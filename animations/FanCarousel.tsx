import { motion, useReducedMotion, type PanInfo } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { ease } from './eases'

type Props = {
  items: ReactNode[]
  cardWidth?: number // px
  aspect?: number // width / height
  peek?: number // how far each further card sticks out, as a share of cardWidth
  className?: string
}

// Cards fanned around a centre card: each step away shrinks by 0.89x, tilts a
// little more (max ~7.5deg) and tucks behind. Drag sideways, click a side
// card, or use arrow keys to bring one to the centre. Wraps around.
export function FanCarousel({ items, cardWidth = 320, aspect = 0.8, peek = 0.35, className }: Props) {
  const [active, setActive] = useState(0)
  const reduce = useReducedMotion()
  const n = items.length
  const go = (d: number) => setActive((a) => (a + d + n) % n)
  const onPanEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 40) go(info.offset.x < 0 ? 1 : -1)
  }

  return (
    <motion.div
      className={className}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      onKeyDown={(e) => (e.key === 'ArrowRight' ? go(1) : e.key === 'ArrowLeft' ? go(-1) : undefined)}
      onPanEnd={onPanEnd}
      style={{ position: 'relative', height: cardWidth / aspect + 48, touchAction: 'pan-y', userSelect: 'none' }}
    >
      {items.map((item, i) => {
        // shortest signed distance from the active card, wrapping around
        let s = (i - active) % n
        if (s > n / 2) s -= n
        if (s < -n / 2) s += n
        const d = Math.abs(s)
        const scale = Math.pow(0.89, d)
        const x = Math.sign(s) * (0.5 + peek * d - scale / 2) * cardWidth
        const rotate = Math.sign(s) * 7.5 * (1 - Math.pow(0.7, d))
        return (
          <motion.div
            key={i}
            aria-hidden={s !== 0}
            onClick={() => s !== 0 && go(s)}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: cardWidth,
              height: cardWidth / aspect,
              marginLeft: -cardWidth / 2,
              marginTop: -cardWidth / aspect / 2,
              zIndex: 100 - d,
            }}
            animate={{ x, rotate, scale }}
            transition={{ duration: reduce ? 0 : 0.6, ease: ease.drift }}
          >
            {item}
          </motion.div>
        )
      })}
    </motion.div>
  )
}
