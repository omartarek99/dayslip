import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useLayoutEffect, useRef, useState } from 'react'
import { ease, inViewMargin } from './eases'

type Props = {
  text: string
  as?: 'p' | 'div' | 'span'
  className?: string
  trigger?: 'mount' | 'view'
  duration?: number
  stagger?: number
  delay?: number
  curve?: keyof typeof ease
}

// Paragraph splits into its rendered lines; each line rises out of its own
// clipped slot (yPercent 100 -> 0). Lines are re-measured on resize, so the
// split always matches the real wrapping. Defaults: 0.6s, 0.03s/line, power2.out.
export function LineMaskReveal({
  text,
  as: Tag = 'p',
  className,
  trigger = 'view',
  duration = 0.6,
  stagger = 0.03,
  delay = 0,
  curve = 'power2Out',
}: Props) {
  const ref = useRef<HTMLParagraphElement>(null)
  const seen = useInView(ref, { once: true, margin: inViewMargin(85) })
  const reduce = useReducedMotion()
  const [lines, setLines] = useState<string[] | null>(null)
  const words = text.split(/\s+/).filter(Boolean)

  // Pass 1 renders plain words, measure their tops, then pass 2 renders lines.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      setLines(null) // back to words so wrapping is natural
      requestAnimationFrame(() => {
        const out: string[][] = []
        let top = -Infinity
        el.querySelectorAll<HTMLElement>('[data-w]').forEach((w) => {
          if (w.offsetTop > top + 2) {
            out.push([])
            top = w.offsetTop
          }
          out[out.length - 1].push((w.textContent ?? '').trim())
        })
        setLines(out.map((l) => l.join(' ')))
      })
    }
    measure()
    let width = el.clientWidth
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      measure()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [text])

  const play = trigger === 'mount' || seen
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {lines
        ? lines.map((line, i) => (
            <span key={i} aria-hidden style={{ display: 'block', overflow: 'clip' }}>
              <motion.span
                style={{ display: 'block' }}
                initial={{ y: reduce ? '0%' : '100%' }}
                animate={play ? { y: '0%' } : undefined}
                transition={{ duration: reduce ? 0 : duration, delay: delay + i * stagger, ease: ease[curve] }}
              >
                {line}
              </motion.span>
            </span>
          ))
        : words.map((w, i) => (
            <span key={i} aria-hidden data-w style={{ visibility: 'hidden' }}>
              {i > 0 && ' '}
              {w}
            </span>
          ))}
    </Tag>
  )
}
