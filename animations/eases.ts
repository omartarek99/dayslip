import type { useInView } from 'framer-motion'

// Cubic-bezier curves used across the catalogue (framer-motion `ease` arrays).
// GSAP names in comments so timings read the same as the README.
type Bezier = [number, number, number, number]

export const ease = {
  drift: [0.3, 0.9, 0.1, 1] as Bezier, // soft "glide in" out-curve
  punch: [0.7, 0, 0.16, 1] as Bezier, // sharp in-out
  expoOut: [0.16, 1, 0.3, 1] as Bezier, // expo.out
  expoInOut: [0.87, 0, 0.13, 1] as Bezier, // expo.inOut
  power2Out: [0.33, 1, 0.68, 1] as Bezier, // power2.out
  power3InOut: [0.76, 0, 0.24, 1] as Bezier, // power3.inOut
  backOut: [0.34, 1.56, 0.64, 1] as Bezier, // back.out
}

// "top 85%" in ScrollTrigger terms = element top crosses 85% of viewport height.
type Margin = NonNullable<Parameters<typeof useInView>[1]>['margin']
export const inViewMargin = (pct: number) => `0px 0px -${100 - pct}% 0px` as Margin
