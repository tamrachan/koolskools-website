import { lazy, Suspense, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import Carousel from "../components/Carousel";
import SchoolSearch from "../components/SchoolSearch";
import SectionDivider, { waveCutBottom, waveHeight, waveOverlap } from "../components/SectionDivider";

/* The journey (with anime.js and the map data) loads as its own chunk, so the rest of the site
 * doesn't download it. Its placeholder has the same shape, including the #journey anchor below a
 * wave-height strip, so nothing shifts and /#journey links land in the same place either way. */
const JourneyHistory = lazy(() => import("../components/JourneyHistory"));

function JourneyPlaceholder() {
    return (
        <div className="bg-bg" style={{ paddingTop: waveHeight }}>
            <div id="journey" className="h-[calc(100svh-5rem)] scroll-mt-20" />
        </div>
    );
}
import GoToButton from "../components/GoToButton";
import handsImage from "../assets/images/hands_IMG_8681.jpeg";
import aboutImage from "../assets/images/school_IMG_8175.jpeg";
import thirdImage from "../assets/images/IMG_9114.jpg";
import earthImage from "../assets/images/earth.svg";
import heroVideo from "../assets/images/hero_video.webm";

/* The hero video plays until you're halfway down the hero, then stops */
const VIDEO_STOP_AT = 1 / 2;

function Home() {
    const { hash } = useLocation();
    const heroRef = useRef<HTMLElement>(null);

    useEffect(() => {
        const hero = heroRef.current;
        if (!hero) return;
        const navHeight = hero.getBoundingClientRect().top + window.scrollY;
        let frame = 0;
        const update = () => {
            frame = 0;
            const scrolled = navHeight - hero.getBoundingClientRect().top;
            const pastHalfway = scrolled >= hero.offsetHeight * VIDEO_STOP_AT;
            // The carousel clones its first slide for looping, so there can be more than one video
            hero.querySelectorAll("video").forEach((video) => {
                if (pastHalfway) video.pause();
                else if (video.paused) video.play().catch(() => {});
            });
        };
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };
        update();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            window.removeEventListener("scroll", onScroll);
            cancelAnimationFrame(frame);
        };
    }, []);

    // React Router doesn't scroll to #anchors itself, e.g. returning from /journey to /#journey
    useEffect(() => {
        if (!hash) return;
        document.getElementById(hash.slice(1))?.scrollIntoView();
    }, [hash]);

    return (
        <>
            {/* Hero */}
            {/* Above the journey, with its slides cut to the wave so the map shows through the curve */}
            <section ref={heroRef} className="relative z-10 h-[calc(100svh-5rem)]">
                <Carousel
                    className="h-full"
                    slidesStyle={waveCutBottom}
                    label="Uniforms that change the world"
                    images={[
                        /* The video file itself is darkened (whites peak at about 75%), so brighten it back,
                           then let the light page show through so the slides fade into the background */
                        <video src={heroVideo} autoPlay muted loop playsInline className="opacity-80 brightness-[1.3]" />,
                        <img src={handsImage} alt="Hands" className="opacity-80" />,
                        <img src={aboutImage} alt="Schoolchildren" className="opacity-80" />,
                        <img src={thirdImage} alt="Schoolchildren" className="opacity-80" />
                    ]}
                >
                    <h1 className="flex flex-col font-quote uppercase leading-[0.85] text-surface drop-shadow-lg drop-shadow-accent-dark/15 [-webkit-text-stroke:0.2em_var(--color-accent-dark)] [paint-order:stroke_fill]">
                        <span className="text-6xl tracking-[0.08em] md:text-8xl">Uniforms</span>
                        <span className="text-4xl md:text-6xl">
                            {/* Same hue as the palette colour, lightened to stand out against the dark outline */}
                            That <span className="text-[oklch(from_var(--color-accent-light)_0.85_c_h)]">Change</span> The{" "}
                            <span className="text-[oklch(from_var(--color-green)_0.85_c_h)]">World</span>
                        </span>
                    </h1>
                    <SchoolSearch />
                </Carousel>
            </section>


            {/* The Journey lives here on the page. It tucks up under the hero's wavy edge, so when the
                map is zoomed in it runs right up to the curve; its own button starts it. The bottom padding
                is where the next section's wave lands, so it never covers the journey's controls */}
            <section className="relative bg-bg" style={{ marginTop: waveOverlap, paddingBottom: waveHeight }}>
                <Suspense fallback={<JourneyPlaceholder />}>
                    <JourneyHistory />
                </Suspense>
            </section>

            {/* Join The Revolution */}
            <section id="revolution" className="relative flex min-h-svh scroll-mt-20 items-center justify-center bg-sky">
                <SectionDivider fill="fill-sky" />
                <div className="relative flex w-full max-w-3xl flex-col items-center"> 
                    <div className="relative flex w-full max-w-xl items-center justify-center"> 
                        <img src={earthImage} alt="Earth" className="h-auto w-full max-w-md"/>
                        <div className=" absolute inset-0 flex flex-col items-center justify-center gap-4 text-center">
                            <h2 className="font-heading text-center font-bold text-5xl sm:text-5xl md:text-6xl">
                                <span className="text-heading"> Join The </span> 
                                <span className="whitespace-nowrap text-accent">Revolution.</span>
                            </h2> 
                            <GoToButton href="/contact"> {/* might need to change link to a signup school page? */}
                                Sign up your school now 
                            </GoToButton>
                        </div>
                    </div>

                </div>
            </section>
        </>
    );
}

export default Home;
