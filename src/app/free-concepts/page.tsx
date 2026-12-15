import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Mail, PenTool, Sparkles } from "lucide-react";
import { ConceptForm } from "@/components/concept-form";
import { IconTile } from "@/components/icon-tile";
import { JsonLd } from "@/components/json-ld";
import { SimpleFaq, type Faq } from "@/components/marketing";
import { SiteShell } from "@/components/site-shell";
import { breadcrumbSchema, faqSchema, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Free Storyboard & 3 Video Concepts | Scribebunny",
  description:
    "Get an illustrated storyboard and three video ideas based on your website, reviewed by our studio. In your inbox within 24 hours, no commitment.",
  path: "/free-concepts",
});

const steps = [
  {
    icon: PenTool,
    title: "Tell us about your business",
    text: "Share your site and the email where you want your storyboard. A short brief helps us pick the right audience.",
  },
  {
    icon: Sparkles,
    title: "We research and sketch",
    text: "We research your website, draft three stories and illustrate four scenes from the first one.",
  },
  {
    icon: Mail,
    title: "Concepts land in your inbox",
    text: "Our team reviews the ideas, then emails you a private link within 24 hours. You can order any of the three.",
  },
];

const faqs: Faq[] = [
  {
    question: "Are the 3 concepts really free?",
    answer:
      "Yes. There's no cost and no commitment. If you love a concept, we can turn it into your video, but you never have to buy anything.",
  },
  {
    question: "Who creates the storyboard?",
    answer:
      "We use AI to help draft the ideas and illustrate the opening concept. A member of our studio checks the story and artwork before you receive them.",
  },
  {
    question: "What do I get in each concept?",
    answer:
      "A title, the style (whiteboard or 2D animation), the opening hook, a scene-by-scene story, the look and feel, and why it fits your business.",
  },
];

export default function FreeConceptsPage() {
  return (
    <SiteShell>
      <JsonLd data={faqSchema(faqs)} />
      <JsonLd
        data={breadcrumbSchema("Free Video Concepts", "/free-concepts")}
      />
      <main className="relative overflow-x-hidden bg-[linear-gradient(135deg,#FFF5F5_0%,#FFFFFF_50%,#FFF9F0_100%)] text-slate-800">
        <section className="relative z-10 px-6 pt-32 pb-16 sm:px-8 lg:px-12 lg:pt-36">
          <div className="mx-auto grid max-w-7xl items-start gap-12 lg:grid-cols-[1fr_1fr]">
            <div className="text-center lg:text-left">
              <h1 className="font-display text-[2.65rem] leading-[1.04] font-extrabold tracking-tight text-gray-800 sm:text-6xl">
                See your story in{" "}
                <span className="text-[#d82929]">four frames.</span>
              </h1>
              <p className="mt-4 max-w-xl text-lg leading-relaxed">
                Send us your website. We’ll sketch one storyboard and write
                three video ideas for your business, free within 24 hours.
              </p>
              <a
                href="#concept-form"
                className="btn-primary mt-5 inline-block lg:hidden"
              >
                Get my free storyboard
              </a>
              <figure className="mt-6">
                <Image
                  src="/bakery-storyboard.webp"
                  alt="A customer orders a croissant on her phone, the baker packs it and she cycles away with breakfast."
                  width={1536}
                  height={1024}
                  priority
                  className="w-full rounded-2xl border-[3px] border-gray-800"
                />
                <figcaption className="mt-2 text-sm text-gray-600">
                  Sample storyboard · A bakery’s morning pickup service.{" "}
                  <Link
                    href="/free-concepts/sample"
                    className="font-bold underline"
                  >
                    See all three ideas
                  </Link>
                </figcaption>
              </figure>
              <p className="mt-4 text-sm">
                More examples for{" "}
                <Link
                  className="font-semibold underline"
                  href="/explainer-videos-for-lawyers"
                >
                  law firms
                </Link>{" "}
                and{" "}
                <Link
                  className="font-semibold underline"
                  href="/explainer-videos-for-medical-practices"
                >
                  medical practices
                </Link>
              </p>
            </div>
            <div
              id="concept-form"
              className="scroll-mt-32 rounded-[1.75rem] border-4 border-gray-800 bg-white p-6 shadow-[10px_10px_0_#FFE66D] sm:p-8"
            >
              <h2 className="font-display text-3xl font-bold text-gray-800">
                Get 3 free video concepts
              </h2>
              <p className="mt-2 mb-6 text-gray-700">
                Includes a free four-frame storyboard. No card required.
              </p>
              <ConceptForm />
            </div>
          </div>
        </section>

        <div className="section-divider" />

        <section className="relative z-10 py-20">
          <div className="mx-auto max-w-6xl px-6 sm:px-8 lg:px-12">
            <h2 className="font-display mb-12 text-center text-5xl font-bold text-gray-800">
              How it works
            </h2>
            <ol className="grid gap-8 md:grid-cols-3">
              {steps.map((step, index) => (
                <li key={step.title} className="service-card">
                  <IconTile
                    icon={step.icon}
                    tone={
                      index === 1 ? "coral" : index === 2 ? "teal" : "yellow"
                    }
                  />
                  <h3 className="mb-2 text-2xl font-bold text-gray-800">
                    {index + 1}. {step.title}
                  </h3>
                  <p className="text-gray-700">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="section-divider" />

        <section className="relative z-10 py-20">
          <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
            <h2 className="font-display mb-12 text-center text-5xl font-bold text-gray-800">
              Questions
            </h2>
            <SimpleFaq items={faqs} />
          </div>
        </section>
      </main>
    </SiteShell>
  );
}
