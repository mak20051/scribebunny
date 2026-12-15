import { NextResponse } from "next/server";
import { publishedBoard, updateConceptRequest } from "@/lib/concepts";
import { leadSource } from "@/lib/lead-source";
import { findVideoPackage } from "@/lib/packages";
import { createCheckout, paymentsEnabled } from "@/lib/payments";

export async function POST(request: Request) {
  if (!paymentsEnabled()) {
    console.error("Checkout failed: STRIPE_SECRET_KEY is not set");
    return NextResponse.json(
      { error: "Checkout is not available right now." },
      { status: 503 },
    );
  }

  const { packageId, attribution, storyboard } =
    (await request.json().catch(() => null)) ?? {};
  const videoPackage = findVideoPackage(packageId);
  if (!videoPackage) {
    return NextResponse.json({ error: "Unknown package." }, { status: 400 });
  }

  try {
    const selected =
      storyboard &&
      typeof storyboard.id === "string" &&
      Number.isInteger(storyboard.choice)
        ? await publishedBoard(storyboard.id, storyboard.key)
        : null;
    const concept = selected?.board.concepts[storyboard?.choice - 1];
    if (storyboard && (!selected || !concept || packageId !== "single")) {
      return NextResponse.json({ error: "Unknown concept." }, { status: 400 });
    }
    const url = await createCheckout(
      videoPackage,
      new URL(request.url).origin,
      selected?.source ?? leadSource(request, attribution),
      selected && concept
        ? {
            id: storyboard.id,
            choice: storyboard.choice,
            title: concept.title,
            email: selected.email,
            website: selected.website,
          }
        : undefined,
    );
    if (selected) {
      await updateConceptRequest(storyboard.id, (current) => {
        if (current.storyboard)
          current.storyboard.checkout = {
            at: new Date().toISOString(),
            choice: storyboard.choice,
          };
      }).catch(() => console.error("Could not record storyboard checkout"));
    }
    return NextResponse.json({ url });
  } catch (error) {
    console.error("Checkout session failed", error);
    return NextResponse.json(
      { error: "Checkout is not available right now." },
      { status: 500 },
    );
  }
}
