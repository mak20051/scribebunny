import Image from "next/image";
import Link from "next/link";
import { CheckoutButton } from "@/components/checkout-button";
import { PortalShell } from "@/components/portal-shell";
import type { Concept } from "@/lib/concepts";
import { formatUsd, videoPackages, VIDEO_SPEC } from "@/lib/packages";
import { EMAIL } from "@/lib/site";

export function Storyboard({
  concepts,
  access,
}: {
  concepts: Concept[];
  access?: { id: string; key: string };
}) {
  const [single, five] = videoPackages;
  const price = formatUsd(single.priceCents);
  return (
    <PortalShell label={access ? "Your storyboard" : "Example"}>
      <header className="mb-8 max-w-3xl">
        <p className="font-bold uppercase tracking-wider text-[#b92626]">
          Storyboard · Idea 01
        </p>
        <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight sm:text-6xl">
          {concepts[0].title}
        </h1>
        <p className="mt-4 text-xl leading-relaxed">{concepts[0].hook}</p>
      </header>
      <figure className="rounded-3xl border-4 border-gray-800 bg-white p-3 shadow-[6px_6px_0_#FFE66D]">
        <Image
          priority
          unoptimized
          src={
            access
              ? `/concepts/${access.id}/image?k=${access.key}`
              : "/bakery-storyboard.webp"
          }
          width={1536}
          height={1024}
          alt={concepts[0].story.join(" ")}
          className="h-auto w-full rounded-2xl"
        />
        <figcaption className="p-3 text-sm font-semibold">
          Concept sketch · We’ll refine the artwork and script with you before
          animation.
        </figcaption>
      </figure>
      <h2 className="font-display mt-12 text-4xl font-bold">
        {access
          ? "Which story should we animate?"
          : "Three ways to tell the bakery’s story"}
      </h2>
      <p className="mt-3 max-w-3xl text-lg">
        Choose one for {price}. Your video includes a script, voiceover, music
        and {VIDEO_SPEC.revisions}, {VIDEO_SPEC.length}. {single.turnaround}.
      </p>
      <section className="mt-7 grid gap-6 lg:grid-cols-3">
        {concepts.map((c, index) => (
          <article
            key={index}
            className="flex flex-col rounded-3xl border-[3px] border-gray-800 bg-white p-6"
          >
            <p className="font-bold text-[#b92626]">
              0{index + 1} · {c.style}
            </p>
            <h3 className="font-display mt-2 text-2xl font-bold">{c.title}</h3>
            <p className="mt-4 italic">“{c.hook}”</p>
            <ol className="my-5 list-decimal space-y-2 pl-5">
              {c.story.map((beat, n) => (
                <li key={n}>{beat}</li>
              ))}
            </ol>
            <p className="mb-6 text-gray-700">{c.whyItFits}</p>
            <div className="mt-auto">
              {access ? (
                <CheckoutButton
                  packageId="single"
                  storyboard={{ ...access, choice: index + 1 }}
                  label={`Choose ${index + 1} · ${price}`}
                />
              ) : (
                <Link
                  className="btn-primary block text-center"
                  href="/free-concepts#concept-form"
                >
                  Get my own ideas
                </Link>
              )}
            </div>
          </article>
        ))}
      </section>
      <aside className="mt-8 rounded-2xl bg-[#FFF5C2] p-6 text-lg">
        <b>Thinking about a series?</b> Your first {price} counts toward the{" "}
        {formatUsd(five.priceCents)} five-video package. Add four more for{" "}
        {formatUsd(five.priceCents - single.priceCents)} after delivery.{" "}
        <a
          href={`mailto:${EMAIL}?subject=${access?.id ?? "Storyboard"}`}
          className="font-bold underline"
        >
          Ask the studio a question
        </a>
      </aside>
    </PortalShell>
  );
}
