import { useId } from "react";
import { MAP_H, MAP_W, countries, mapLabels, mapWaves } from "./journeyMapData";

/* Real borders (generated from Natural Earth by scripts/build-journey-map.mjs), drawn in the
 * site's style: tinted land on shallow-water coasts, the UK and India outlined with a shadow below,
 * and the whole map fading into the sea at its edges.
 *
 * The journey camera zooms by scaling the map, so anything that should keep its on-screen size
 * (line widths, labels, wave marks) multiplies by --map-inv, which the camera sets to 1/scale.
 * --map-zoom is the zoom relative to the overview. Both default to 1 for a static map. */

const land = countries.filter((c) => c.id === "land");
const featured = countries.filter((c) => c.featured);

const tint = (color: string, amount: number) => `color-mix(in oklab, ${color} ${amount}%, var(--color-surface))`;
const FILLS = {
    // Pale sky-white, like a classroom wall map: quiet, but lighter than the sea so land and sea
    // stay distinct even with sunlight washing out the screen
    land: tint("var(--color-sky)", 22),
    uk: tint("var(--color-green)", 30),
    india: tint("var(--color-sand)", 24),
} as const;

/* Softly fades the map out towards its edges, so it never ends on a hard line.
 * Ids are unique per map, so more than one map on a page can't pick up another's mask */
function EdgeFade({ id }: { id: string }) {
    return (
        <defs>
            <linearGradient id={`${id}-x`}>
                <stop offset="0" stopColor="black" />
                <stop offset="0.07" stopColor="white" />
                <stop offset="0.93" stopColor="white" />
                <stop offset="1" stopColor="black" />
            </linearGradient>
            <linearGradient id={`${id}-y`} x2="0" y2="1">
                <stop offset="0" stopColor="black" />
                <stop offset="0.1" stopColor="white" />
                <stop offset="0.9" stopColor="white" />
                <stop offset="1" stopColor="black" />
            </linearGradient>
            <mask id={`${id}-inner`}>
                <rect width={MAP_W} height={MAP_H} fill={`url(#${id}-y)`} />
            </mask>
            <mask id={id}>
                <rect width={MAP_W} height={MAP_H} fill={`url(#${id}-x)`} mask={`url(#${id}-inner)`} />
            </mask>
        </defs>
    );
}

export function MapCountries({ className = "" }: { className?: string }) {
    // useId's punctuation isn't safe inside url(#...), so keep only plain characters
    const fadeId = `map-fade-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
    return (
        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className={className} aria-hidden="true">
            <EdgeFade id={fadeId} />
            <g mask={`url(#${fadeId})`}>
                {/* The sea a step deeper than the page, so the coasts read clearly */}
                <rect x={-400} y={-400} width={MAP_W + 800} height={MAP_H + 800} fill="color-mix(in oklab, var(--color-accent-light) 18%, var(--color-bg))" />

                {/* Shallow water along every coast */}
                <g fill="none" stroke="var(--color-accent-light)" strokeOpacity={0.18} strokeLinejoin="round" style={{ strokeWidth: "calc(14px * var(--map-inv, 1))" }}>
                    {countries.map((c) => <path key={c.id} d={c.d} />)}
                </g>

                {land.map((c) => (
                    <path
                        key={c.id}
                        d={c.d}
                        fill={FILLS.land}
                        stroke="var(--color-inactive)"
                        strokeOpacity={0.35}
                        strokeLinejoin="round"
                        style={{ strokeWidth: "calc(1px * var(--map-inv, 1))" }}
                    />
                ))}

                <g fill="var(--color-heading)" style={{ transform: "translateY(calc(4px * var(--map-inv, 1)))" }}>
                    {featured.map((c) => <path key={c.id} d={c.d} />)}
                </g>
                {featured.map((c) => (
                    <path
                        key={c.id}
                        d={c.d}
                        fill={FILLS[c.id]}
                        stroke="var(--color-heading)"
                        strokeLinejoin="round"
                        style={{ strokeWidth: "calc(2px * var(--map-inv, 1))" }}
                    />
                ))}
            </g>

            {/* Two rolling lines per mark, sized in screen pixels like the labels */}
            {mapWaves.map(([x, y]) => (
                <g
                    key={`${x},${y}`}
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeOpacity={0.35}
                    strokeWidth={2}
                    strokeLinecap="round"
                    style={{ transform: `translate(${x}px, ${y}px) scale(var(--map-inv, 1))` }}
                >
                    <path d="M-30 0 q7.5 -8 15 0 t15 0 t15 0 t15 0" />
                    <path d="M-20 10 q7.5 -8 15 0 t15 0 t15 0" strokeOpacity={0.6} />
                </g>
            ))}
        </svg>
    );
}

const VISIBILITY = {
    always: "1",
    // Detail labels fade in as the camera zooms past 2x; overview labels fade out past 3x
    detail: "clamp(0, calc(var(--map-zoom, 1) - 2), 1)",
    overview: "clamp(0, calc(4 - var(--map-zoom, 1)), 1)",
} as const;

/* Where a label sits relative to its place: the pointer's tip lands on the place itself */
/* Where a label sits relative to its place. The pointer's tip lands on the place itself;
 * it's drawn with a softly rounded tip, overlapping the pill by a pixel so they read as one shape */
const LABEL_SIDES = {
    above: {
        className: "flex-col pb-2.5",
        origin: "50% 100%",
        translate: "translate(-50%, -100%)",
        pointer: { width: 18, height: 11, d: "M0 0H18L11.2 8.6Q9 11.4 6.8 8.6Z", className: "-mt-px" },
    },
    below: {
        className: "flex-col-reverse pt-2.5",
        origin: "50% 0%",
        translate: "translate(-50%, 0)",
        pointer: { width: 18, height: 11, d: "M0 11H18L11.2 2.4Q9 -0.4 6.8 2.4Z", className: "-mb-px" },
    },
    right: {
        className: "flex-row-reverse pl-2.5",
        origin: "0% 50%",
        translate: "translate(0, -50%)",
        pointer: { width: 11, height: 18, d: "M11 0V18L2.4 11.2Q-0.4 9 2.4 6.8Z", className: "-mr-px" },
    },
} as const;

/* Place names, each pointing at its place. Positioned as a percentage of the map so they
 * work at any size; the pointer tip sits on the place, whatever the zoom.
 * Styled after the Figma design: a solid fill with a darker offset shadow, no outline. The
 * shadow is cast by pill and pointer together, so the point gets one too.
 * They're labels, not buttons, so no thick under-border */
export function MapLabels() {
    return (
        <>
            {mapLabels.map(({ text, at: [x, y], side, show, color }) => {
                const { pointer, ...layout } = LABEL_SIDES[side];
                // The accent label is dark enough to take white text, like Southampton in the design
                const dark = color === "var(--color-accent)";
                const fill = dark ? color : tint(color, 55);
                const shadow = `color-mix(in oklab, ${color} ${dark ? 30 : 65}%, var(--color-heading))`;
                return (
                    <span
                        key={text}
                        className={`pointer-events-none absolute flex items-center transition-opacity duration-300 ${layout.className}`}
                        style={{
                            left: `${(x / MAP_W) * 100}%`,
                            top: `${(y / MAP_H) * 100}%`,
                            transformOrigin: layout.origin,
                            transform: `${layout.translate} scale(var(--map-inv, 1))`,
                            opacity: VISIBILITY[show],
                            filter: `drop-shadow(-6px 5px 0 ${shadow})`,
                        }}
                    >
                        <span
                            className={`whitespace-nowrap rounded-full px-3.5 py-1 font-heading text-lg ${dark ? "text-surface" : "text-heading"}`}
                            style={{ backgroundColor: fill }}
                        >
                            {text}
                        </span>
                        <svg
                            aria-hidden="true"
                            width={pointer.width}
                            height={pointer.height}
                            viewBox={`0 0 ${pointer.width} ${pointer.height}`}
                            className={`shrink-0 overflow-visible ${pointer.className}`}
                        >
                            <path d={pointer.d} fill={fill} />
                        </svg>
                    </span>
                );
            })}
        </>
    );
}
