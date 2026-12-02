import type { CSSProperties } from 'react';
import { waveDivider } from '../utils/wave';

// This is the shallow squiggle built once from sin functions
// See utils/wave.ts to get the math
const wave = waveDivider();

/* The same wave, cut out of the bottom of an element as a mask instead of painted over it,
 * so whatever sits underneath shows through the curve. Give the next section
 * `waveOverlap` as its top margin so it slides up beneath the cut. */
// Explicit width and height give the mask image its real aspect ratio, so `100% auto` sizes it right.
// The shape runs a little past the bottom so no sliver of the element survives along its lower edge
const [, , boxWidth, boxHeight] = wave.viewBox.split(' ').map(Number);
const BLEED = 3;
const waveMask = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${boxWidth}" height="${boxHeight + BLEED}" viewBox="0 0 ${boxWidth} ${boxHeight + BLEED}" preserveAspectRatio="none"><path d="${wave.d}"/><rect y="${boxHeight - 1}" width="${boxWidth}" height="${BLEED + 1}"/></svg>`,
)}")`;
const solid = 'linear-gradient(#000, #000)';

export const waveCutBottom: CSSProperties = {
  maskImage: `${waveMask}, ${solid}`,
  maskSize: '100% auto, 100% 100%',
  maskPosition: 'bottom, top',
  maskRepeat: 'no-repeat',
  maskComposite: 'exclude',
  WebkitMaskImage: `${waveMask}, ${solid}`,
  WebkitMaskSize: '100% auto, 100% 100%',
  WebkitMaskPosition: 'bottom, top',
  WebkitMaskRepeat: 'no-repeat',
  WebkitMaskComposite: 'xor',
};

/* The wave's height, for margin or padding: their percentages are of the width, like the wave itself.
 * `waveOverlap` tucks a section up under the cut; `waveHeight` makes room for the next section's wave */
export const waveHeight = `calc(100% / ${wave.aspectRatio})`;
export const waveAspectRatio = wave.aspectRatio;
export const waveOverlap = `calc(-100% / ${wave.aspectRatio})`;

type SectionDividerProps = {
  fill: string;   /** Background colour of the section this belongs to */
  flip?: boolean; /** Mirror the wave horizontally so repeated dividers don't look identical */
  className?: string;
};

/**
 * The wavy top edge of a section. Use it as the first child of a `relative`
 * section. It renders above the section's top edge. Make sure fill matches 
 * the section's background colour.
 */
export default function SectionDivider({ fill, flip = false, className = '' }: SectionDividerProps) {
  return (
    <svg
      viewBox={wave.viewBox}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      // -translate-y-full lifts it clear of the section, top-px then drops it
      // back by one to close the sub-pixel seam
      className={`pointer-events-none absolute inset-x-0 top-px z-10 w-full -translate-y-full ${
        flip ? '-scale-x-100' : ''
      } ${className}`}
      style={{ aspectRatio: wave.aspectRatio }}
    >
      <path d={wave.d} className={fill} />
    </svg>
  );
}
