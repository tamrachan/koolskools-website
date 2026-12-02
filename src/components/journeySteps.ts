import ginningPress from "../assets/images/journey/ginning-press.jpg";
import ginningCleaning from "../assets/images/journey/ginning-cleaning.jpg";
import spinningSliver from "../assets/images/journey/spinning-sliver.jpg";
import spinningFrame from "../assets/images/journey/spinning-frame.jpg";
import spinningCones from "../assets/images/journey/spinning-cones.jpg";
import knittingMachine from "../assets/images/journey/knitting-machine.jpg";
import dyeingFabric from "../assets/images/journey/dyeing-fabric.jpg";
import cmtStitching from "../assets/images/journey/cmt-stitching.jpg";
import { mapPoints } from "./journeyMapData";

export type JourneyPhoto = { src: string; alt: string };

export type JourneyStep = {
    title: string;
    place: string;
    when?: string;
    /** Months of the year the step happens in, 0 = January */
    months?: number[];
    /** Months it sometimes runs into, shown lighter */
    sometimesMonths?: number[];
    body: string;
    photos: JourneyPhoto[];
    drawing?: "seedlings";
    /** Theme colour for the marker and card accent */
    color: string;
    /** Marker position in map units, from scripts/build-journey-map.mjs */
    marker: [number, number];
    /** Camera zoom relative to the fitted overview */
    zoom: number;
};

/* Facts and dates are from Andy Ashcroft's email of 11 October 2026 ("Cotton Journey Slides").
 * Only the farm stages have fixed seasons; the factory stages follow on after harvest.
 * Only the states are known, so marker positions within them are illustrative: change them,
 * and the map, in scripts/build-journey-map.mjs. */
export const journeySteps: JourneyStep[] = [
    {
        title: "Planting",
        place: "Orissa, India",
        when: "May – June",
        months: [4, 5],
        body: "Cotton is typically planted in May and June. Ours is grown organically from non-GMO seed, in the red soil of Orissa in eastern India.",
        photos: [],
        drawing: "seedlings",
        color: "var(--color-green)",
        marker: [...mapPoints.planting],
        zoom: 3.5,
    },
    {
        title: "Harvest",
        place: "Orissa, India",
        when: "October – December, sometimes January",
        months: [9, 10, 11],
        sometimesMonths: [0],
        body: "Cotton isn't picked once. The bolls open over several weeks. In a good season the fields are picked three or four times; in a lean one, two or three.",
        photos: [],
        color: "var(--color-sand)",
        marker: [...mapPoints.harvest],
        zoom: 3.5,
    },
    {
        title: "Ginning",
        place: "Telangana, India",
        body: "Picked cotton arrives at the gin and is piled into a mountain. Ginning pulls the seed and plant matter out of the fibre, then presses it into bales for the spinners. The result is clean cotton.",
        photos: [
            { src: ginningCleaning, alt: "A worker sorting a large heap of raw cotton" },
            { src: ginningPress, alt: "A bale press inside the ginning factory" },
        ],
        color: "var(--color-rose)",
        marker: [...mapPoints.ginning],
        zoom: 4.5,
    },
    {
        title: "Spinning",
        place: "Tamil Nadu, India",
        body: "Clean fibre is combed into a loose rope called sliver, drawn finer and finer, then twisted into organic cotton yarn and wound onto cones.",
        photos: [
            { src: spinningSliver, alt: "A hand holding a rope of combed cotton above large cans" },
            { src: spinningFrame, alt: "A cone of white yarn in front of rows of spinning machines" },
            { src: spinningCones, alt: "A pyramid of yarn cones packed and ready to leave the spinning factory" },
        ],
        color: "var(--color-teal)",
        marker: [...mapPoints.spinning],
        zoom: 7,
    },
    {
        title: "Knitting",
        place: "Tamil Nadu, India",
        body: "The yarn becomes fabric on circular knitting machines. T-shirts are 100% Fairtrade organic cotton. Polo shirts, and the fleece for sweatshirts, hoodies and cardigans, knit that cotton together with recycled polyester.",
        photos: [{ src: knittingMachine, alt: "Fresh fabric coming off a circular knitting machine" }],
        color: "var(--color-sky)",
        marker: [...mapPoints.knitting],
        zoom: 7,
    },
    {
        title: "Dyeing",
        place: "Tamil Nadu, India",
        body: "Colour goes in with planet-friendly dyes. The wastewater is cleaned by reverse osmosis plants and used again.",
        photos: [{ src: dyeingFabric, alt: "Rolls of finished fabric stacked on shelves in a factory" }],
        color: "var(--color-accent-light)",
        marker: [...mapPoints.dyeing],
        zoom: 7,
    },
    {
        title: "Cut, Make and Trim",
        place: "Tamil Nadu, India",
        body: "Dyed fabric arrives on rolls, is cut into panels and sewn into garments. Each one is labelled in recycled cotton and packed in environmentally friendly packaging.",
        photos: [{ src: cmtStitching, alt: "Rows of workers sewing garments at their machines" }],
        color: "var(--color-accent)",
        marker: [...mapPoints.cmt],
        zoom: 7,
    },
];

export const finale = {
    title: "Shipped to the UK",
    place: "Southampton, then schools across the UK",
    body: "Most of it travels by ship to KoolSkools in Southampton. From there it goes out to schools from Kirkwall to Plymouth, and Portadown to Northampton.",
    color: "var(--color-green)",
};
