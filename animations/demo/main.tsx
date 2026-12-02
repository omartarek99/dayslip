// Preview of every component. Run from dayslip/: npx vite animations/demo --port 5190
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../ambient.css'
import {
  AccordionItem,
  AutoRotator,
  BlockWipeHeadline,
  DigitRoller,
  FadeUpStagger,
  FanCarousel,
  HideOnScrollHeader,
  LineMaskReveal,
  RollLabel,
  SlideUpList,
} from '..'

function Demo() {
  const [price, setPrice] = useState(29)
  return (
    <>
      <HideOnScrollHeader>
        {({ scrolled }) => (
          <div style={{ padding: scrolled ? 8 : 20, background: '#000c', transition: 'padding .3s' }}>Header</div>
        )}
      </HideOnScrollHeader>
      <section>
        <BlockWipeHeadline lines={['Plan less', 'do more']} accent="#c8ff3d" cover="#eee" />
        <LineMaskReveal
          trigger="mount"
          delay={0.6}
          text="A paragraph that splits into its real lines and lifts each one out of a mask, a few hundredths of a second apart."
        />
        <SlideUpList trigger="mount" delay={0.8} className="row" itemClassName="logo">
          <span>Alpha</span>
          <span>Bravo</span>
          <span>Charlie</span>
        </SlideUpList>
        <button className="pill">
          <RollLabel>Hover me</RollLabel>
        </button>
      </section>
      <section>
        <h2>
          €<DigitRoller value={price} />
        </h2>
        <button onClick={() => setPrice((p) => (p === 29 ? 240 : 29))}>Toggle price</button>
        <FadeUpStagger>
          <p>Feature one</p>
          <p>Feature two</p>
          <p>Feature three</p>
        </FadeUpStagger>
      </section>
      <section>
        <FanCarousel items={[1, 2, 3, 4, 5, 6].map((n) => <div key={n} className="card anim-blur-in">{n}</div>)} cardWidth={240} />
      </section>
      <section>
        <AutoRotator seconds={3} items={['"Quote one."', '"Quote two."', '"Quote three."']} />
        <AccordionItem question="What is this?" answer="An answer whose lines rise out of masks after the panel opens." />
        <div className="anim-shimmer" style={{ height: 16, marginTop: 24, borderRadius: 8 }} />
      </section>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Demo />)
