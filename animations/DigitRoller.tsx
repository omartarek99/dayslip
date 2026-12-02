import { animate, useInView, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { ease, inViewMargin } from './eases'

type Props = {
  value: number
  minDigits?: number
  trigger?: 'mount' | 'view'
  duration?: number // first roll
  changeDuration?: number // later value changes
  className?: string
}

const STRIP = Array.from({ length: 30 }, (_, i) => i % 10) // 0-9 three times

// Odometer: each digit is a vertical strip of 0-9 x3 in a 1em window.
// First roll travels from the 10th row to row 20+d (a full extra spin);
// rightmost digit leads, others follow 0.08s apart. Changes re-roll in place.
export function DigitRoller({
  value,
  minDigits = 2,
  trigger = 'view',
  duration = 2,
  changeDuration = 1.5,
  className,
}: Props) {
  const root = useRef<HTMLSpanElement>(null)
  const seen = useInView(root, { once: true, margin: inViewMargin(100) })
  const reduce = useReducedMotion()
  const rolled = useRef(false)
  const digits = String(Math.round(Math.abs(value))).padStart(minDigits, '0').split('').map(Number)

  useEffect(() => {
    if (!root.current || (trigger === 'view' && !seen)) return
    const strips = root.current.querySelectorAll<HTMLElement>('[data-strip]')
    const first = !rolled.current
    rolled.current = true
    const controls = [...strips].map((el, i) => {
      const to = `${-20 - digits[i]}em`
      if (reduce) return animate(el, { y: to }, { duration: 0 })
      const fromRight = strips.length - 1 - i
      return animate(
        el,
        first ? { y: ['-10em', to] } : { y: to },
        {
          duration: first ? duration : changeDuration,
          delay: fromRight * (first ? 0.08 : 0.05),
          ease: ease.expoInOut,
        },
      )
    })
    return () => controls.forEach((c) => c.stop())
    // digits is derived from value; join keeps the dep stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits.join(''), seen, trigger, reduce, duration, changeDuration])

  return (
    <span
      ref={root}
      className={className}
      aria-label={String(value)}
      style={{ display: 'inline-flex', height: '1em', overflow: 'hidden', lineHeight: 1 }}
    >
      {digits.map((_, i) => (
        <span key={digits.length - i} aria-hidden style={{ width: '1ch', overflow: 'hidden' }}>
          <span data-strip style={{ display: 'flex', flexDirection: 'column', transform: 'translateY(-10em)' }}>
            {STRIP.map((n, k) => (
              <span key={k} style={{ height: '1em', fontVariantNumeric: 'tabular-nums', textAlign: 'center' }}>
                {n}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  )
}
