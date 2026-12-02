import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, spring as makeSpring, stagger, svg, utils } from "animejs";
import { FaArrowRight, FaArrowRotateLeft, FaEarthEurope, FaPlay, FaShip } from "react-icons/fa6";
import boatImage from "../assets/images/boat.svg";
import { journeySteps, finale, type JourneyStep } from "./journeySteps";
import { MAP_H, MAP_W, schoolTowns, seaRoute, ukCentre } from "./journeyMapData";
import { MapCountries, MapLabels } from "./MapArt";
import { waveAspectRatio } from "./SectionDivider";

const FINALE = journeySteps.length + 1; // 0 = overview, 1..7 = steps, 8 = shipped to the UK
const VOYAGE_MS = 4800;
const SWELL_MS = 800;
const WAKE_LENGTH = 90; // map units of route behind the boat
const WAKE_HALF_WIDTH = 9; // at the far end of the wake
const WAKE_SAMPLES = 16;

/* The journey lives on the home page; finishing it carries on down to the next section */
const FINISH_SECTION = "revolution";
const JOURNEY_SECTION = "journey";

function scrollToSection(id: string) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/* Matches the `side:` variant in index.css: card beside the map rather than below it */
const SIDE_QUERY = "(min-width: 768px), (min-width: 560px) and (orientation: landscape)";
const isSide = () => window.matchMedia(SIDE_QUERY).matches;

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];


type Pausable = { pause: () => unknown };

const fitFor = (w: number, h: number) => Math.min(w / MAP_W, h / MAP_H) * 0.92;

/* Tells the map how far it's zoomed, so lines, labels and markers can keep their on-screen size */
function syncMapScale(cam: HTMLElement, fit: number) {
    const scale = parseFloat(String(utils.get(cam, "scale"))) || fit;
    cam.style.setProperty("--map-inv", String(1 / scale));
    cam.style.setProperty("--map-zoom", String(scale / fit));
}

/* Where the camera sits for a step: the step's marker is pinned to an anchor
 * point on screen, leaving room for the info card (right on side layouts, below otherwise) */
function cameraFor(step: number, w: number, h: number, docked = false) {
    const fit = fitFor(w, h);
    const wide = isSide();
    let focus: [number, number] = [MAP_W / 2, MAP_H / 2];
    let zoom = 1;
    let anchor: [number, number] = wide ? [0.56, 0.5] : [0.5, 0.55];

    if (step >= 1 && step < FINALE) {
        const s = journeySteps[step - 1];
        focus = s.marker;
        zoom = wide ? s.zoom : s.zoom * 1.7; // narrow screens fit to width, so zoom further
        anchor = wide ? [0.3, 0.5] : [0.5, 0.26];
    } else if (step === FINALE && docked) {
        // In port: close in on the UK and the schools lighting up
        focus = ukCentre;
        zoom = wide ? 5.5 : 8;
        anchor = wide ? [0.3, 0.5] : [0.5, 0.3];
    } else if (step === FINALE) {
        zoom = wide ? 0.85 : 1;
        anchor = wide ? [0.36, 0.5] : [0.5, 0.3];
    }

    const scale = fit * zoom;
    return {
        translateX: anchor[0] * w - focus[0] * scale,
        translateY: anchor[1] * h - focus[1] * scale,
        scale,
    };
}

/* V-shaped wake: a point at the boat, widening along the route behind it. Runs every frame of the
 * voyage, so each route point is measured once and the direction comes from its neighbours */
function wakePath(route: SVGPathElement, total: number, along: number) {
    const span = Math.min(along, WAKE_LENGTH);
    if (span < 1) return "";
    const points = Array.from({ length: WAKE_SAMPLES + 1 }, (_, i) =>
        route.getPointAtLength(Math.min(total, along - (i / WAKE_SAMPLES) * span)),
    );
    const left: string[] = [];
    const right: string[] = [];
    points.forEach((p, i) => {
        const a = points[Math.max(0, i - 1)];
        const b = points[Math.min(WAKE_SAMPLES, i + 1)];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const len = Math.hypot(dx, dy) || 1;
        const half = (WAKE_HALF_WIDTH * i) / WAKE_SAMPLES * (span / WAKE_LENGTH);
        const [nx, ny] = [(-dy / len) * half, (dx / len) * half];
        left.push(`${p.x + nx} ${p.y + ny}`);
        right.unshift(`${p.x - nx} ${p.y - ny}`);
    });
    return `M${left.join(" L")} L${right.join(" L")} Z`;
}

const TRAIL_POINTS = journeySteps.map((s) => s.marker);

/* One segment of a centripetal Catmull-Rom spline through every stop, as a cubic Bezier.
 * Centripetal (alpha 0.5) never loops or overshoots on tight turns. The segments join smoothly
 * into one curve, but stay separate paths so they can be drawn in step by step */
function trailPath(i: number) {
    const last = TRAIL_POINTS.length - 1;
    const [p0, p1, p2, p3] = [i - 1, i, i + 1, i + 2].map((n) => TRAIL_POINTS[Math.max(0, Math.min(last, n))]);
    const dist = (a: number[], b: number[]) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
    const [d1, d2, d3] = [dist(p0, p1), dist(p1, p2), dist(p2, p3)];
    const control = (from: number[], to: number[], before: number[], dA: number, dB: number) =>
        dA === 0
            ? from
            : from.map((v, k) => (dA * dA * to[k] - dB * dB * before[k] + (2 * dA * dA + 3 * dA * dB + dB * dB) * v) / (3 * dA * (dA + dB)));
    const c1 = control(p1, p2, p0, d1, d2);
    const c2 = control(p2, p1, p3, d3, d2);
    return `M${p1.join(" ")} C${c1.join(" ")} ${c2.join(" ")} ${p2.join(" ")}`;
}

function JourneyHistory() {
    const [step, setStep] = useState(0);
    const stepRef = useRef(step);
    const stageRef = useRef<HTMLDivElement>(null);
    const cameraRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const seaRef = useRef<SVGPathElement>(null);
    const boatRef = useRef<SVGGElement>(null);
    const sizeRef = useRef<SVGGElement>(null);
    const rockRef = useRef<SVGGElement>(null);
    const wakeRef = useRef<SVGPathElement>(null);
    const firstRun = useRef(true);
    const dockedRef = useRef(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const frameRef = useRef<HTMLDivElement>(null);
    const inViewRef = useRef(false);
    // The journey sits on the home page, so it waits until it's scrolled into view to start
    const [started, setStarted] = useState(false);

    const go = useCallback((next: number) => {
        setStep(Math.max(0, Math.min(FINALE, next)));
    }, []);

    // Track whether the journey is on screen: it starts the first time it's mostly in view,
    // and only takes the arrow keys while it is, so they don't hijack the rest of the page
    useEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        const observer = new IntersectionObserver(([entry]) => {
            inViewRef.current = entry.intersectionRatio >= 0.6;
            if (entry.intersectionRatio >= 0.35) setStarted(true);
        }, { threshold: [0, 0.35, 0.6] });
        observer.observe(root);
        return () => observer.disconnect();
    }, []);

    // Keyboard navigation, while the journey is on screen
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (!inViewRef.current || e.altKey || e.ctrlKey || e.metaKey) return;
            // Leave the arrow keys alone while someone is typing
            if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable='true']")) return;
            if (e.key === "ArrowRight" && stepRef.current === FINALE) {
                e.preventDefault();
                scrollToSection(FINISH_SECTION);
                return;
            }
            const keys: Record<string, number> = { ArrowRight: stepRef.current + 1, ArrowLeft: stepRef.current - 1 };
            if (!(e.key in keys)) return;
            e.preventDefault();
            go(keys[e.key]);
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [go]);

    // Keep the camera framed when the window resizes
    useEffect(() => {
        const stage = stageRef.current;
        const frame = frameRef.current;
        if (!stage || !frame) return;
        const observer = new ResizeObserver(() => {
            const cam = cameraRef.current;
            if (cam) {
                utils.set(cam, cameraFor(stepRef.current, frame.clientWidth, frame.clientHeight, dockedRef.current));
                syncMapScale(cam, fitFor(frame.clientWidth, frame.clientHeight));
            }
        });
        observer.observe(stage);
        return () => observer.disconnect();
    }, []);

    // Play the animation for the current step
    useLayoutEffect(() => {
        stepRef.current = step;
        dockedRef.current = false;
        const stage = stageRef.current;
        const frame = frameRef.current;
        const cam = cameraRef.current;
        if (!stage || !frame || !cam || !started) return;

        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const ms = (n: number) => (reduce ? 0 : n);
        // A spring sets its own duration, so reduced motion swaps it for an instant ease
        const spring = reduce ? "linear" : makeSpring({ bounce: 0.3, duration: 420 });
        const wide = isSide();
        const first = firstRun.current;
        firstRun.current = false;
        const running: Pausable[] = [];
        const play = (anim: Pausable) => running.push(anim);
        // Not every card has photos, a month strip or a drawing, so skip what isn't there
        const playAll = (targets: ArrayLike<Element>, params: Parameters<typeof animate>[1]) => {
            if (targets.length) play(animate(Array.from(targets), params));
        };

        // Camera: fly to the step, then everything else arrives once it's nearly there
        const target = cameraFor(step, frame.clientWidth, frame.clientHeight);
        const fit = fitFor(frame.clientWidth, frame.clientHeight);
        // Bigger zooms fly longer, so a jump from the overview into Orissa glides rather than lurches
        const fromScale = parseFloat(String(utils.get(cam, "scale"))) || target.scale;
        const zoomChange = Math.abs(Math.log2(target.scale / fromScale));
        const flightMs = ms(Math.min(1800, 850 + 350 * zoomChange));
        const arrive = first ? ms(150) : Math.round(flightMs * 0.65);
        if (first) {
            utils.set(cam, target);
            syncMapScale(cam, fit);
        }
        if (step === FINALE) {
            // Pull out to watch the voyage, then close in on the UK as the ship docks.
            // One keyframed animation, because a second one would cancel the first
            const port = cameraFor(FINALE, frame.clientWidth, frame.clientHeight, true);
            const flight = first ? 0 : flightMs;
            const keys = (prop: "translateX" | "translateY" | "scale") => [
                { to: target[prop], duration: flight, ease: "inOutSine" },
                { to: port[prop], delay: Math.max(0, arrive + ms(VOYAGE_MS) - flight), duration: ms(1100), ease: "inOutQuart" },
            ];
            play(animate(cam, {
                translateX: keys("translateX"), translateY: keys("translateY"), scale: keys("scale"),
                onUpdate: () => syncMapScale(cam, fit),
                onComplete: () => { dockedRef.current = true; },
            }));
        } else if (!first) {
            play(animate(cam, { ...target, duration: flightMs, ease: "inOutSine", onUpdate: () => syncMapScale(cam, fit) }));
        }
        const overview = step === 0 || step === FINALE;

        // Markers
        cam.querySelectorAll<SVGGElement>("[data-marker]").forEach((el, i) => {
            const n = i + 1;
            if (step === 0) {
                play(animate(el, {
                    opacity: [0, 1], scale: [0.6, 1],
                    delay: arrive + ms(i * 60), duration: ms(400), ease: spring,
                }));
            } else if (n === step) {
                play(animate(el, {
                    opacity: 1, scale: [0.8, 1.25], translateY: 0,
                    delay: arrive, duration: ms(500), ease: spring,
                }));
            } else {
                play(animate(el, {
                    opacity: overview || n < step ? 1 : 0.35,
                    scale: overview ? 1 : n < step ? 0.9 : 0.75,
                    translateY: 0,
                    duration: ms(500), ease: "outQuad",
                }));
            }
        });

        // Trail between markers, drawn up to the current step
        const trail = svg.createDrawable(cam.querySelectorAll("[data-trail]"));
        trail.forEach((segment, i) => {
            const drawn = overview || i + 2 <= step;
            play(animate(segment, {
                draw: drawn ? "0 1" : "0 0",
                delay: step === 0 ? arrive + ms(200 + i * 90) : drawn ? Math.max(0, arrive - ms(250)) : 0,
                duration: ms(drawn ? 500 : 200),
                ease: "inOutSine",
            }));
        });

        // Boat sails to Southampton in the finale
        const sea = seaRef.current;
        const wake = wakeRef.current;
        const boat = boatRef.current;
        const size = sizeRef.current;
        const rock = rockRef.current;
        const schools = cam.querySelectorAll<SVGCircleElement>("[data-school]");
        if (sea && wake && boat && size && rock) {
            const [seaLine] = svg.createDrawable(sea);
            const length = sea.getTotalLength();
            const sail = { progress: 0 };
            const placeBoat = () => {
                const along = sail.progress * length;
                const p = sea.getPointAtLength(along);
                boat.setAttribute("transform", `translate(${p.x} ${p.y})`);
                wake.setAttribute("d", wakePath(sea, length, along));
            };
            placeBoat();
            if (step === FINALE) {
                const voyage = { delay: arrive, duration: ms(VOYAGE_MS), ease: "inOutSine" };
                play(animate(seaLine, { draw: ["0 0", "0 1"], ...voyage }));
                // The wake follows the boat in, then dies away once it's moored
                play(animate(wake, {
                    opacity: [{ from: 1, to: 1, duration: ms(VOYAGE_MS) }, { to: 0, duration: ms(600) }],
                    delay: arrive,
                }));
                play(animate(sail, { progress: [0, 1], ...voyage, onUpdate: placeBoat }));
                // Opacity only on the outer group: a CSS transform there would override its route position
                play(animate(boat, { opacity: [0, 1], delay: arrive, duration: ms(300) }));
                // Springs in at full size, then settles smaller in port so the Southampton label stays readable
                play(animate(size, {
                    scale: [
                        { from: 0.4, to: 1, duration: ms(400), ease: spring },
                        { to: 0.6, delay: ms(VOYAGE_MS - 400), duration: ms(450), ease: spring },
                    ],
                    delay: arrive,
                }));
                // Then the schools it's bound for light up across the UK
                play(animate(schools, {
                    opacity: [0, 1], scale: [0, 1],
                    delay: stagger(ms(50), { start: arrive + ms(VOYAGE_MS) }), duration: ms(400), ease: spring,
                }));
                if (!reduce) {
                    // Rolls on the swell for the voyage, then comes to rest level in port
                    const swells = Math.floor(VOYAGE_MS / SWELL_MS);
                    const swell = (amount: number) => [
                        ...Array.from({ length: swells }, (_, i) => ({
                            to: i % 2 ? amount : -amount, duration: SWELL_MS, ease: "inOutSine",
                        })),
                        { to: 0, duration: 450, ease: spring },
                    ];
                    play(animate(rock, { rotate: swell(9), translateY: swell(6), delay: arrive }));
                }
            } else {
                utils.set(seaLine, { draw: "0 0" });
                utils.set([boat, wake], { opacity: 0 });
                utils.set(schools, { opacity: 0 });
            }
        }

        // Overview title or step card
        const panel = cardRef.current;
        if (panel) {
            play(animate(panel, {
                opacity: [0, 1],
                translateX: [wide && step !== 0 ? 24 : 0, 0],
                translateY: [wide || step === 0 ? 0 : 16, 0],
                delay: Math.max(0, arrive - ms(250)), duration: ms(350), ease: "outQuart",
            }));
            play(animate(panel.querySelectorAll("[data-reveal]"), {
                opacity: [0, 1], translateY: [8, 0],
                delay: stagger(ms(40), { start: arrive }), duration: ms(350), ease: "outQuart",
            }));
            // Photos arrive with the card itself, on the same ease, rather than after it
            playAll(panel.querySelectorAll("[data-photo]"), {
                opacity: [0, 1],
                delay: Math.max(0, arrive - ms(250)), duration: ms(350), ease: "outQuart",
            });
            playAll(panel.querySelectorAll("[data-month]"), {
                scaleY: [0, 1],
                delay: stagger(ms(20), { start: arrive + ms(100) }), duration: ms(400), ease: spring,
            });
            const drawOrder = [...panel.querySelectorAll<SVGPathElement>("[data-draw]")]
                .sort((a, b) => Number(a.dataset.draw) - Number(b.dataset.draw));
            playAll(svg.createDrawable(drawOrder) as unknown as Element[], {
                draw: ["0 0", "0 1"],
                delay: stagger(ms(160), { start: arrive + ms(150) }), duration: ms(600), ease: "inOutSine",
            });
        }

        return () => running.forEach((anim) => anim.pause());
    }, [step, started]);

    const current = step >= 1 && step < FINALE ? journeySteps[step - 1] : null;

    return (
        // The journey sits a wave's height below the top of this block: that strip is tucked under the
        // hero's wavy edge, so focusing the journey (the frame, #journey) scrolls the hero right out of
        // view. The map runs up into that strip and down through the section's bottom padding to the
        // next wave, so it meets both curves; cards and controls stay in the frame.
        // 100cqw is this block's width, the same width the waves are drawn to.
        <div
            ref={rootRef}
            className="relative bg-bg text-left"
            style={{ containerType: "inline-size", paddingTop: `calc(100% / ${waveAspectRatio})` }}
        >
            <div ref={frameRef} id={JOURNEY_SECTION} className="relative h-[calc(100svh-5rem)] scroll-mt-20">
            {/* Map camera: 1 map unit = 1px before scaling, so overlays share the map's coordinates */}
            {/* The map's own box clips it with real overflow: hidden, so a zoomed-in map can't make the
                page wider or taller (a clip-path only hides painting, the page would still scroll onto it) */}
            <div
                ref={stageRef}
                className="absolute inset-x-0 overflow-hidden"
                style={{ top: `calc(-100cqw / ${waveAspectRatio})`, height: `calc(100% + 200cqw / ${waveAspectRatio})` }}
            >
                <div
                    ref={cameraRef}
                    className="absolute left-0 top-0 origin-top-left"
                    style={{ width: MAP_W, height: MAP_H }}
                >
                    <MapCountries className="absolute inset-0 h-full w-full" />

                    <svg
                        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                        className="absolute inset-0 h-full w-full overflow-visible"
                        aria-hidden="true"
                    >
                        {journeySteps.slice(1).map((s, i) => (
                            <path
                                key={s.title}
                                data-trail
                                d={trailPath(i)}
                                fill="none"
                                // A deeper shade of the land it crosses
                                stroke="color-mix(in oklab, var(--color-sand) 75%, var(--color-heading))"
                                strokeLinecap="round"
                                style={{ strokeWidth: "calc(3px * var(--map-inv, 1))" }}
                            />
                        ))}

                        <path ref={wakeRef} fill="var(--color-surface)" fillOpacity={0.45} style={{ opacity: 0 }} />
                        <path
                            ref={seaRef}
                            d={seaRoute}
                            fill="none"
                            // A deeper shade of the sea it crosses
                            stroke="var(--color-accent-light)"
                            strokeLinecap="round"
                            style={{ strokeWidth: "calc(3px * var(--map-inv, 1))" }}
                        />
                    </svg>

                    {/* Boat, schools and markers above the map */}
                    <svg
                        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                        className="absolute inset-0 h-full w-full overflow-visible"
                        aria-hidden="true"
                    >
                        {schoolTowns.map(({ name, at: [x, y] }) => (
                            <g key={name} transform={`translate(${x} ${y})`}>
                                <g style={{ transform: "scale(var(--map-inv, 1))" }}>
                                    <circle
                                        data-school
                                        r={5}
                                        fill="var(--color-accent)"
                                        stroke="var(--color-surface)"
                                        strokeWidth={1.5}
                                        style={{ opacity: 0, transformBox: "fill-box", transformOrigin: "center" }}
                                    />
                                </g>
                            </g>
                        ))}

                        <g ref={boatRef} style={{ opacity: 0 }}>
                            {/* Route position, on-screen size, spring and sway each get their own group
                                so their transforms don't override one another */}
                            <g style={{ transform: "scale(calc(var(--map-inv, 1) * 0.35))" }}>
                                <g ref={sizeRef} style={{ transformBox: "fill-box", transformOrigin: "50% 85%" }}>
                                    <g ref={rockRef} style={{ transformBox: "fill-box", transformOrigin: "50% 85%" }}>
                                        <image href={boatImage} x={-85} y={-130} width={170} height={170} />
                                    </g>
                                </g>
                            </g>
                        </g>

                        {journeySteps.map((s, i) => (
                            <g key={s.title} transform={`translate(${s.marker[0]} ${s.marker[1]})`}>
                                {/* Constant size on screen, a little smaller in the overview so neighbours don't collide */}
                                <g style={{ transform: "scale(calc(var(--map-inv, 1) * clamp(0.5, calc(var(--map-zoom, 1) / 4), 1)))" }}>
                                {i + 1 === step && <circle r={24} fill={s.color} opacity={0.25} />}
                                <g data-marker style={{ opacity: 0, transformBox: "fill-box", transformOrigin: "center" }}>
                                    <circle r={15} fill={s.color} stroke="var(--color-heading)" strokeWidth={2} />
                                    {/* Numbers only once zoomed in: in the overview the markers are too small to read */}
                                    <text
                                        textAnchor="middle"
                                        dominantBaseline="central"
                                        // Dark ink reads on the bright accent colours (5.5:1 or more)
                                        fill="var(--color-heading)"
                                        className="font-heading text-[17px]"
                                        style={{ opacity: "clamp(0, calc(var(--map-zoom, 1) - 2), 1)" }}
                                    >
                                        {i + 1}
                                    </text>
                                </g>
                                </g>
                            </g>
                        ))}
                    </svg>

                    {/* Labels last, so the ship and markers never cover them */}
                    <MapLabels />
                </div>
            </div>

            {/* Overview title or step card, remounted per step so it animates in fresh */}
            <div aria-live="polite">
                {step === 0 && (
                    <div
                        key="overview"
                        ref={cardRef}
                        style={{ opacity: 0 }}
                        className="absolute inset-x-4 top-18 flex max-w-md flex-col gap-3 rounded-3xl bg-surface/80 p-5 shadow-lg backdrop-blur-sm side:bottom-20 side:left-8 side:top-auto side:max-w-sm side:p-6"
                    >
                        <h1 data-reveal style={{ opacity: 0 }} className="font-heading text-4xl text-heading side:text-5xl lg:text-6xl">
                            Cotton's Journey
                        </h1>
                        <p data-reveal style={{ opacity: 0 }} className="text-body side:text-lg">
                            The cotton in every KoolSkools uniform starts as a seed in eastern India, planted in May.
                            Seven stages and a sea voyage later, it's in a UK school.
                        </p>
                        <p data-reveal style={{ opacity: 0 }} className="text-sm text-inactive [@media(pointer:coarse)]:hidden">
                            Press Play or use the arrow keys.
                        </p>
                    </div>
                )}

                {current && (
                    <StepCard key={step} ref={cardRef} step={current} />
                )}

                {step === FINALE && (
                    <StepCard key="finale" ref={cardRef} step={{ ...finale, photos: [] }} />
                )}
            </div>

            {/* Controls, on a pill of their own so the stages have room */}
            <nav aria-label="Journey steps" className="absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
                <div className="flex items-center gap-2 rounded-full bg-surface/85 p-1 shadow-md backdrop-blur-sm sm:gap-3">
                    <button
                        type="button"
                        onClick={() => go(0)}
                        disabled={step === 0}
                        aria-label="Restart the journey"
                        className="pressable flex h-9 items-center justify-center gap-1.5 rounded-full border border-accent-dark bg-surface px-3 text-sm font-semibold text-heading disabled:pointer-events-none disabled:opacity-40"
                    >
                        <FaArrowRotateLeft aria-hidden="true" />
                        <span className="max-sm:hidden">Restart</span>
                    </button>

                    {/* Stages that press like buttons, as tall as Restart and Next with the same press depth,
                        so the whole row lines up. They're big targets (Fitts' law) and fixed-size, so nothing
                        shifts about: only the press, the ring and the opacity animate */}
                    <ol className="m-0 flex list-none items-center gap-1.5 p-0 sm:gap-2">
                        {Array.from({ length: FINALE + 1 }, (_, i) => {
                            const label = i === 0 ? "Overview" : i === FINALE ? finale.title : `${i}. ${journeySteps[i - 1].title}`;
                            const color = i === 0 ? "var(--color-inactive)" : i === FINALE ? finale.color : journeySteps[i - 1].color;
                            const state = i === step ? "current" : i < step ? "visited" : "upcoming";
                            return (
                                <li key={i} className="flex">
                                    <button
                                        type="button"
                                        onClick={() => go(i)}
                                        aria-label={label}
                                        aria-current={i === step ? "step" : undefined}
                                        title={label}
                                        className={`pressable flex h-9 w-5 items-center justify-center rounded-lg border border-accent-dark font-heading text-sm text-heading motion-safe:transition-[opacity,translate,box-shadow] sm:w-8 sm:text-base ${
                                            state === "current"
                                                ? "ring-2 ring-accent-dark ring-offset-2 ring-offset-surface"
                                                : state === "visited" ? "opacity-90 hover:opacity-100" : "opacity-45 hover:opacity-100"
                                        }`}
                                        style={{ backgroundColor: color }}
                                    >
                                        {/* The overview tile is dark slate, so it takes a light globe */}
                                        {i === 0 ? (
                                            <FaEarthEurope aria-hidden="true" className="text-xs text-surface sm:text-sm" />
                                        ) : i === FINALE ? (
                                            <FaShip aria-hidden="true" className="text-xs sm:text-sm" />
                                        ) : (
                                            <span aria-hidden="true">{i}</span>
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                    </ol>

                    <button
                        type="button"
                        onClick={() => {
                            if (step === FINALE) {
                                scrollToSection(FINISH_SECTION);
                                return;
                            }
                            // From the start, also bring the whole journey into view
                            if (step === 0) scrollToSection(JOURNEY_SECTION);
                            go(step + 1);
                        }}
                        aria-label={step === 0 ? "Start the journey" : step === FINALE ? "Next: carry on down the page" : "Next step"}
                        className="pressable flex h-9 items-center justify-center gap-1.5 rounded-full border border-accent-dark bg-accent px-3.5 text-sm font-bold text-surface"
                    >
                        <span className="max-sm:hidden">{step === 0 ? "Play" : "Next"}</span>
                        {step === 0 ? <FaPlay aria-hidden="true" /> : <FaArrowRight aria-hidden="true" />}
                    </button>
                </div>
            </nav>
            </div>
        </div>
    );
}

type CardStep = Pick<JourneyStep, "title" | "place" | "body" | "photos" | "color">
    & Partial<Pick<JourneyStep, "when" | "months" | "sometimesMonths" | "drawing">>;

function StepCard({ ref, step }: {
    ref: React.Ref<HTMLDivElement>;
    step: CardStep;
}) {
    const photos = step.photos;
    return (
        <div
            ref={ref}
            style={{ opacity: 0, borderBottomColor: step.color }}
            className="absolute inset-x-4 bottom-20 max-h-[52%] overflow-y-auto rounded-3xl border-b-[6px] bg-surface shadow-lg side:inset-x-auto side:top-4 side:bottom-20 side:right-6 side:my-auto side:h-fit side:max-h-[calc(100%-6rem)] side:w-[min(30rem,46vw)] lg:right-14"
        >
            <article className="flex flex-col gap-4 p-5 side:p-7">
                <h2 data-reveal style={{ opacity: 0 }} className="font-heading text-3xl leading-tight text-heading md:text-4xl">
                    {step.title}
                </h2>
                <p data-reveal style={{ opacity: 0 }} className="leading-relaxed text-body">
                    {step.body}
                </p>

                <dl data-reveal style={{ opacity: 0 }} className="m-0 grid grid-cols-[auto_1fr] items-start gap-x-5 gap-y-3 border-t border-border/15 pt-4">
                    <dt className="text-sm text-inactive">Where</dt>
                    <dd className="m-0 font-semibold text-heading">{step.place}</dd>
                    {step.when && (
                        <>
                            <dt className="text-sm text-inactive">When</dt>
                            <dd className="m-0 font-semibold text-heading">{step.when}</dd>
                        </>
                    )}
                </dl>

                {step.months && <SeasonStrip months={step.months} sometimes={step.sometimesMonths ?? []} color={step.color} />}

                {photos.length > 0 && (
                    <div className="grid gap-3 pt-1" style={{ gridTemplateColumns: `repeat(${photos.length}, 1fr)` }}>
                        {photos.map((photo) => (
                            <img
                                key={photo.src}
                                data-photo
                                src={photo.src}
                                alt={photo.alt}
                                style={{ opacity: 0 }}
                                className={`w-full rounded-xl object-cover shadow-sm ${photos.length === 1 ? "aspect-video" : photos.length === 2 ? "aspect-[4/3]" : "aspect-square"}`}
                            />
                        ))}
                    </div>
                )}

                {step.drawing === "seedlings" && <Seedlings />}
            </article>
        </div>
    );
}

/* The year at a glance, with the step's months filled in */
function SeasonStrip({ months, sometimes, color }: { months: number[]; sometimes: number[]; color: string }) {
    const names = (list: number[]) => list.map((m) => MONTH_NAMES[m]).join(", ");
    const label = `Months: ${names(months)}${sometimes.length ? `, sometimes ${names(sometimes)}` : ""}`;
    return (
        <div role="img" aria-label={label} data-reveal style={{ opacity: 0 }} className="grid grid-cols-12 gap-1.5 sm:gap-2">
            {MONTHS.map((initial, m) => {
                const active = months.includes(m);
                const maybe = sometimes.includes(m);
                return (
                    <div key={m} className="flex flex-col items-center gap-1">
                        <span
                            data-month
                            className="block h-2.5 w-full origin-bottom rounded-full"
                            style={{
                                backgroundColor: active || maybe ? color : "var(--color-muted)",
                                opacity: maybe ? 0.4 : 1,
                            }}
                        />
                        <span className={`text-xs ${active || maybe ? "font-semibold text-heading" : "text-inactive"}`}>{initial}</span>
                    </div>
                );
            })}
        </div>
    );
}

/* Line drawing of seedlings in the style of the map, drawn on with anime.js */
function Seedlings() {
    const line = { fill: "none", stroke: "var(--color-heading)", strokeWidth: 2.5, strokeLinecap: "round" as const };
    return (
        <svg viewBox="0 0 240 110" className="mx-auto h-auto w-full max-w-xs" aria-hidden="true">
            {/* Leaves come before their stalk so they sit behind it; data-draw is the order they're drawn in */}
            <path data-draw={0} {...line} d="M8 96 C50 88 80 102 120 95 S190 87 232 97" />
            <g>
                <path data-draw={2} {...line} stroke="var(--color-green)" d="M80 68 C66 56 50 58 44 66 C56 74 70 74 80 68" />
                <path data-draw={3} {...line} stroke="var(--color-green)" d="M80 56 C92 40 110 38 118 46 C108 58 92 60 80 56" />
                <path data-draw={1} {...line} d="M80 94 C80 78 78 66 80 50" />
            </g>
            <g>
                <path data-draw={5} {...line} stroke="var(--color-green)" d="M160 80 C150 72 140 73 136 78 C144 84 154 84 160 80" />
                <path data-draw={6} {...line} stroke="var(--color-green)" d="M160 74 C168 64 180 63 185 68 C178 76 168 77 160 74" />
                <path data-draw={4} {...line} d="M160 94 C160 84 159 78 160 70" />
            </g>
        </svg>
    );
}

export default JourneyHistory;
