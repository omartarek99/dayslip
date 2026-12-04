import { useTranslation } from 'react-i18next';
import { FadeUpStagger, FanCarousel, SpinCarousel, WheelCarousel } from '../../../animations';

export type ShowStyle = 'collage' | 'fan' | 'spin' | 'wheel';
export interface ShowPhoto {
  id: string;
  url: string;
  caption: string;
}

/** Fewest photos each animation needs to look right. */
export const MIN_PHOTOS: Record<ShowStyle, number> = { collage: 1, fan: 2, spin: 3, wheel: 3 };
export const STYLES = Object.keys(MIN_PHOTOS) as ShowStyle[];

// Prints lie slightly crooked on the slip, never the same way twice in a row.
const TILT = [-2.5, 1.8, -1.2, 2.6, -2, 1.1, -1.6, 2.2];
// One photo fills the slip, a few share it, many become a mosaic around a hero print.
export const collage = (n: number) =>
  n === 1
    ? 'collage grid grid-cols-1'
    : n === 2
      ? 'collage grid grid-cols-2'
      : n === 3
        ? 'collage collage-3 grid grid-cols-2'
        : 'collage collage-many grid grid-cols-3';

export function Print({ m, i, big }: { m: ShowPhoto; i: number; big?: boolean }) {
  return (
    <figure className="memory-print" style={{ rotate: `${TILT[i % TILT.length]}deg` }}>
      <img
        src={m.url}
        alt={m.caption}
        className={big ? 'h-full w-full object-cover' : 'aspect-square w-full object-cover'}
      />
    </figure>
  );
}

const card = (m: ShowPhoto, captionRoom?: string) => (
  <figure key={m.id} className="memory-print h-full">
    <img
      src={m.url}
      alt={m.caption}
      draggable={false}
      className={`${captionRoom ?? 'h-full'} w-full object-cover`}
    />
    {captionRoom && (
      <figcaption className="truncate pt-0.5 text-center font-receipt text-r-sm uppercase text-receipt-ink">
        {m.caption || ' '}
      </figcaption>
    )}
  </figure>
);

/** A day's photos in one of the gallery animations. Falls back to the collage when there are
 *  too few photos for the chosen one. */
export function MemoryShow({ style, photos }: { style: ShowStyle; photos: ShowPhoto[] }) {
  const { t } = useTranslation();
  const w = window.innerWidth;
  const s = photos.length >= MIN_PHOTOS[style] ? style : 'collage';
  if (s === 'spin')
    return (
      <div dir="ltr">
        <SpinCarousel
          key={photos.length}
          label={t('memories.spin')}
          cardWidth={Math.min(170, Math.round(w * 0.42))}
          aspect={0.8}
          items={photos.map((m) => card(m, 'h-[calc(100%-1.5rem)]'))}
        />
      </div>
    );
  if (s === 'wheel')
    return (
      <div dir="ltr" className="overflow-hidden">
        <WheelCarousel
          key={photos.length}
          label={t('memories.wheel')}
          cardWidth={Math.min(120, Math.round(w * 0.27))}
          radius={Math.min(140, Math.round(w * 0.3))}
          aspect={0.8}
          items={photos.map((m) => card(m))}
        />
      </div>
    );
  if (s === 'fan')
    return (
      <div dir="ltr" className="overflow-hidden py-4">
        <FanCarousel
          key={photos.length}
          cardWidth={Math.min(240, Math.round(w * 0.55))}
          aspect={0.8}
          peek={0.3}
          items={photos.map((m) => card(m, 'h-[calc(100%-1.75rem)]'))}
        />
      </div>
    );
  return (
    <FadeUpStagger
      key={photos.length}
      className={`${collage(photos.length)} mx-auto max-w-sm gap-3 px-1 py-2`}
      trigger="mount"
      y={28}
      stagger={0.09}
    >
      {photos.map((m, i) => (
        <Print key={m.id} m={m} i={i} big={i === 0 && photos.length >= 3} />
      ))}
    </FadeUpStagger>
  );
}
