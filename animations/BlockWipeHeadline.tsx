import { motion, useInView, useReducedMotion } from 'framer-motion'
import { Fragment, useRef } from 'react'
import { ease, inViewMargin } from './eases'

type Props = {
  /** One string per line; each line gets its own pair of cover blocks. */
  lines: string[]
  as?: 'h1' | 'h2' | 'h3'
  className?: string
  /** 'mount' = page-load hero, 'view' = when scrolled into view (top 85%). */
  trigger?: 'mount' | 'view'
  accent?: string // first block, revealed second (brand colour)
  cover?: string // top block, wipes first (text colour)
  lineStagger?: number
}

// Each line starts hidden under two solid blocks. The top block shrinks to the
// right, then the accent block follows 0.1s later, uncovering the text.
export function BlockWipeHeadline({
  lines,
  as: Tag = 'h1',
  className,
  trigger = 'mount',
  accent = 'var(--accent, #c8ff3d)',
  cover = 'currentColor',
  lineStagger = 0.12,
}: Props) {
  const ref = useRef<HTMLHeadingElement>(null)
  const seen = useInView(ref, { once: true, margin: inViewMargin(85) })
  const reduce = useReducedMotion()
  const play = trigger === 'mount' || seen

  const block = (bg: string, delay: number) => (
    <motion.span
      aria-hidden
      style={{ position: 'absolute', inset: '-0.1em', background: bg, transformOrigin: 'right center' }}
      initial={{ scaleX: reduce ? 0 : 1 }}
      animate={play ? { scaleX: 0 } : undefined}
      transition={{ duration: reduce ? 0 : 0.5, delay, ease: ease.power3InOut }}
    />
  )

  return (
    <Tag ref={ref} className={className}>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          <span style={{ position: 'relative', display: 'inline-block' }}>
            <span style={{ display: 'block', whiteSpace: 'nowrap' }}>{line}</span>
            {block(accent, i * lineStagger + 0.1)}
            {block(cover, i * lineStagger)}
          </span>
        </Fragment>
      ))}
    </Tag>
  )
}
