/* Generates src/components/journeyMapData.ts from Natural Earth borders (via world-atlas).
 * Run with `npm run map` after changing anything below. The site itself ships only the
 * generated path data, so none of these libraries reach the browser. */
import { readFileSync, writeFileSync } from "node:fs";
import { geoConicEqualArea, geoPath } from "d3-geo";
import { line, curveCatmullRom } from "d3-shape";
import { feature } from "topojson-client";
import { presimplify, quantile, simplify } from "topojson-simplify";

const OUT = new URL("../src/components/journeyMapData.ts", import.meta.url);
const WIDTH = 1500;
const HEIGHT = 900;
const PAD = 40;

/* Equal-area conic, centred between the UK and India so neither is stretched */
const projection = geoConicEqualArea().parallels([15, 50]).rotate([-45, 0]);

/* Everything the map must show, as [longitude, latitude] */
const frame = { type: "MultiPoint", coordinates: [[-11, 60], [2, 49], [68, 6], [92, 8], [92, 30]] };
projection.fitExtent([[PAD, PAD], [WIDTH - PAD, HEIGHT - PAD]], frame);

/* Journey stops. Only the states are known, so these sit inside them for illustration */
const stops = {
    planting: [83.5, 20.7], // Orissa
    harvest: [84.4, 19.9], // Orissa
    ginning: [79.6, 18.0], // Telangana
    // Tamil Nadu: laid out in order along a gentle arc, so the trail between them reads clearly
    spinning: [77.2, 11.5],
    knitting: [77.7, 10.6],
    dyeing: [78.5, 10.1],
    cmt: [79.2, 10.7],
    southampton: [-1.4, 50.91],
};

/* Place labels, each pointing at its place. "side" is where the label sits relative to it.
 * "detail" labels only show once the camera zooms in, so they never pile up; "overview" ones only before.
 * Colours match the journey stops in that place. */
const labels = [
    { text: "India", at: [79.0, 25.0], side: "above", show: "overview", color: "var(--color-sand)" },
    // Below the port, out in the Channel, so it never covers the south coast
    { text: "Southampton", at: stops.southampton, side: "below", show: "always", color: "var(--color-accent)" },
    // Points at the east coast so the label sits out in the North Sea, clear of the UK
    { text: "United Kingdom", at: [0.4, 53.1], side: "right", show: "detail", color: "var(--color-green)" },
    { text: "Orissa", at: stops.planting, side: "above", show: "detail", color: "var(--color-green)" },
    { text: "Telangana", at: stops.ginning, side: "above", show: "detail", color: "var(--color-rose)" },
    { text: "Tamil Nadu", at: [77.9, 11.9], side: "above", show: "detail", color: "var(--color-teal)" },
];

/* Where the finale camera centres once the ship has docked */
const ukCentre = [-3.2, 54.6];

/* Towns named in the schools list on koolskools4u.co.uk (December 2026), spread across the UK */
const schoolTowns = {
    Kirkwall: [-2.96, 58.98],
    Ullapool: [-5.16, 57.9],
    Elgin: [-3.32, 57.65],
    Aberdeen: [-2.1, 57.15],
    Inverurie: [-2.38, 57.28],
    Edinburgh: [-3.19, 55.95],
    Glasgow: [-4.25, 55.86],
    Stranraer: [-5.03, 54.9],
    Dumfries: [-3.61, 55.07],
    Portadown: [-6.44, 54.42],
    Lancaster: [-2.8, 54.05],
    Hyde: [-2.08, 53.45],
    Northampton: [-0.9, 52.24],
    Cardiff: [-3.18, 51.48],
    Plymouth: [-4.14, 50.38],
};

/* Decorative wave marks at sea */
const waves = [[62.0, 18.0], [88.5, 15.0], [-16.0, 45.0], [18.0, 34.0], [68.0, 7.0]];

/* A typical container route: round southern India, through the Suez Canal and the Mediterranean */
const seaWaypoints = [
    stops.cmt, [78.4, 8.6], [77.3, 7.6], [73.0, 9.5], [65.0, 12.5], [55.0, 13.0], [48.0, 12.3],
    [43.4, 12.6], [41.5, 15.5], [38.5, 20.5], [35.5, 25.5], [33.5, 28.3], [32.55, 29.95], [32.35, 31.25],
    [28.0, 33.4], [20.0, 35.3], [12.0, 37.2], [5.0, 37.6], [-1.5, 36.4], [-5.6, 35.95], [-9.5, 36.8],
    [-10.0, 40.5], [-9.8, 44.0], [-7.0, 47.3], [-5.3, 49.0], [-3.0, 50.1], [-1.4, 50.91],
];

const round = ([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
const project = (lonLat) => round(projection(lonLat));

const load = (file) => {
    const world = JSON.parse(readFileSync(new URL(`../node_modules/world-atlas/${file}`, import.meta.url)));
    return feature(world, world.objects.countries).features;
};
/* Land runs well past the frame, so its edges are never cut in view: the map fades out instead */
projection.clipExtent([[-400, -400], [WIDTH + 400, HEIGHT + 400]]);
const path = geoPath(projection).digits(1);

/* The UK and India are the story, so they get the detailed borders;
 * everything else is one quiet landmass at the same detail, so close-ups match */
const FEATURED = new Set(["826", "356"]); // ISO numeric: United Kingdom, India
/* Detailed land, simplified just enough to keep the file small without blocky close-ups */
const LAND_DETAIL = 0.04; // share of points kept
const landRaw = presimplify(JSON.parse(readFileSync(new URL("../node_modules/world-atlas/land-50m.json", import.meta.url))));
/* Where the camera zooms in, keep every point, so the coast matches the detailed UK and India
 * borders exactly (otherwise the coarser land shows behind them, e.g. at Sri Lanka) */
// Generous margins, because the coast turns into long straight lines where a zone ends
const FULL_DETAIL = [[[60, -2], [104, 32]], [[-16, 42], [14, 64]]]; // [[west, south], [east, north]]
const zoomedIn = ([lon, lat]) => FULL_DETAIL.some(([[w, s], [e, n]]) => lon >= w && lon <= e && lat >= s && lat <= n);
for (const arc of landRaw.arcs) for (const point of arc) if (zoomedIn(point)) point[2] = Infinity;
const land = simplify(landRaw, quantile(landRaw, LAND_DETAIL));
const shapes = [
    // Everything else is one landmass with no internal borders, so it stays quiet
    { featured: false, id: "land", d: path(feature(land, land.objects.land)) },
    ...load("countries-50m.json").filter((c) => FEATURED.has(c.id)).map((c) => ({ featured: true, id: c.id === "826" ? "uk" : "india", d: path(c) })),
].filter((c) => c.d);

const seaRoute = line().curve(curveCatmullRom.alpha(0.5))(seaWaypoints.map(project));

const data = {
    MAP_W: WIDTH,
    MAP_H: HEIGHT,
    mapPoints: Object.fromEntries(Object.entries(stops).map(([k, v]) => [k, project(v)])),
    mapLabels: labels.map(({ at, ...rest }) => ({ ...rest, at: project(at) })),
    schoolTowns: Object.entries(schoolTowns).map(([name, at]) => ({ name, at: project(at) })),
    mapWaves: waves.map(project),
    ukCentre: project(ukCentre),
    seaRoute: seaRoute.replace(/(\d+\.\d)\d+/g, "$1"),
    countries: shapes,
};

const ts = `/* Generated by scripts/build-journey-map.mjs from Natural Earth (public domain). Do not edit. */
/* eslint-disable */
export const MAP_W = ${data.MAP_W};
export const MAP_H = ${data.MAP_H};
export const mapPoints = ${JSON.stringify(data.mapPoints)} as const satisfies Record<string, [number, number]>;
export const mapLabels: { text: string; at: [number, number]; side: "above" | "below" | "right"; show: "overview" | "detail" | "always"; color: string }[] = ${JSON.stringify(data.mapLabels)};
export const schoolTowns: { name: string; at: [number, number] }[] = ${JSON.stringify(data.schoolTowns)};
export const mapWaves: [number, number][] = ${JSON.stringify(data.mapWaves)};
export const ukCentre: [number, number] = ${JSON.stringify(data.ukCentre)};
export const seaRoute = ${JSON.stringify(data.seaRoute)};
export const countries: { featured: boolean; id: "land" | "uk" | "india"; d: string }[] = ${JSON.stringify(data.countries)};
`;
writeFileSync(OUT, ts);
console.log(`Wrote ${OUT.pathname}: ${shapes.length} countries, ${(ts.length / 1024).toFixed(0)} KB`);
