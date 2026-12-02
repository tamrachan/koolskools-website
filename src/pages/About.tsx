import BlobFrame from "../components/BlobFrame";
import aboutImage from "../assets/images/school_IMG_8175.jpeg";

function About() {
    return (
        <section className="mx-auto grid w-full max-w-[1126px] items-center gap-12 px-6 py-20 text-left md:grid-cols-[1fr_1.2fr] md:px-10">
            <div className="flex flex-col gap-6">
                <h1 className="font-heading text-5xl text-heading">About Us</h1>
                <p className="text-md/6 text-body">
                    School life is tough on clothes; ours are tougher. Made without harmful
                    chemicals, our garments are soft on sensitive skin and built to survive
                    both the playground and the washing machine. It’s high-performance school
                    wear that feels as good as it looks, wash after wash...
                </p>
            </div>
            <BlobFrame
                src={aboutImage}
                alt="Eight schoolchildren holding up signs saying 'Happy Fairtrade in Education Week'"
                className="mx-auto max-w-md"
            />
        </section>
    );
}

export default About;
