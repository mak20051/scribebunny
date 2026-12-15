import { after, NextResponse } from "next/server";
import { requestConcepts } from "@/lib/concepts";
import { forwardToCrm } from "@/lib/crm";
import { leadSource, sourceSummary } from "@/lib/lead-source";

export const maxDuration = 120;

const field = (value: unknown, max: number) =>
  (typeof value === "string" ? value : "").trim().slice(0, max);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) ?? {};
  // Hidden field real people never fill in.
  if (field(body.company, 200)) return NextResponse.json({ ok: true });

  const lead = {
    name: field(body.name, 120),
    email: field(body.email, 200),
    phone: field(body.phone, 40),
    website: field(body.website, 300) || undefined,
    details: field(body.details, 2000) || undefined,
  };
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(lead.email)) {
    return NextResponse.json(
      { error: "Please enter a valid business email." },
      { status: 400 },
    );
  }
  const digits = lead.phone.replace(/\D/g, "");
  if (
    lead.phone &&
    (!/^\+?[\d(). /-]+$/.test(lead.phone) ||
      digits.length < 6 ||
      digits.length > 17)
  ) {
    return NextResponse.json(
      { error: "Please enter a valid phone number or leave it blank." },
      { status: 400 },
    );
  }
  const address = lead.website ?? "";
  const url = URL.parse(
    /^https?:\/\//i.test(address) ? address : "https://" + address,
  );
  if (
    !url ||
    /\s/.test(address) ||
    url.username ||
    url.password ||
    url.port ||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) ||
    url.hostname.endsWith(".local") ||
    (/^\w+:/.test(address) && !/^https?:\/\//i.test(address))
  ) {
    return NextResponse.json(
      { error: "Please enter a public website, like yourcompany.com." },
      { status: 400 },
    );
  }
  lead.name ||= url.hostname.replace(/^www\./, "");
  lead.website = url.origin + url.pathname;
  if (process.env.VERCEL_ENV === "preview") {
    return NextResponse.json({ ok: true, preview: true });
  }
  const reminders = body.reminders === true;

  try {
    const source = leadSource(request, body.attribution);
    const created = await requestConcepts(
      lead,
      source,
      { reminders },
      field(body.submissionId, 60),
    );
    if (!created) return NextResponse.json({ ok: true });
    after(() =>
      forwardToCrm({
        ...lead,
        message: [
          `Storyboard request ${created.id}. ${lead.details ?? ""}`.trim(),
          reminders
            ? "Requested example and reminders."
            : "Storyboard delivery only.",
          sourceSummary(source),
        ].join("\n\n"),
      }),
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[concepts] request failed:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again or email us." },
      { status: 500 },
    );
  }
}
