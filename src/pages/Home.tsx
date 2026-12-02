import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import Carousel from "../components/Carousel";
import SchoolSearch from "../components/SchoolSearch";
import SectionDivider from "../components/SectionDivider";
import GoToButton from "../components/GoToButton";
import JourneyMap from "../components/JourneyMap";
import handsImage from "../assets/images/hands_IMG_8681.jpeg";
import aboutImage from "../assets/images/school_IMG_8175.jpeg";
import thirdImage from "../assets/images/IMG_9114.jpg";
import earthImage from "../assets/images/earth.svg";
import heroVideo from "../assets/images/hero_video.webm";
import {FaEarthEurope} from "react-icons/fa6";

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
            <section ref={heroRef} className="h-[calc(100svh-5rem)]">
                <Carousel
                    className="h-full"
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

            {/* The Journey*/}
            <section id="journey" className="relative flex min-h-svh scroll-mt-20 items-center justify-center bg-accent-subtle">
                <SectionDivider fill="fill-accent-subtle" flip />
                
                <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-24">
                    
                    <div className="flex justify-end pr-8">
                        <GoToButton href="/journey">
                            The Journey <FaEarthEurope className="ml-2 shrink-0 translate-y-[3px]"/>
                        </GoToButton>
                    </div>
                    <JourneyMap />
                </div>

                {/* <p className="rounded-2xl border-2 border-dashed border-inactive px-10 py-8 font-heading text-3xl text-inactive">
                    The Journey
                </p> */}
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
