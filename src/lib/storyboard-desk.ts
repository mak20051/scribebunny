import type { ConceptRequest, Concept } from "./concepts";
import type { PortalOrder } from "./portal";

function text(value: unknown, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    throw new Error("Missing or overlong storyboard field");
  return value.trim();
}

export function parseDraft(data: unknown): Concept[] {
  if (!Array.isArray(data) || data.length !== 3)
    throw new Error("Expected three concepts");
  const ideas = data.map((item) => {
    if (
      !item ||
      !["Whiteboard", "2D animation"].includes(item.style) ||
      !Array.isArray(item.story) ||
      item.story.length !== 4
    )
      throw new Error("Check style and four beats");
    return {
      title: text(item.title, 120),
      style: String(item.style),
      hook: text(item.hook, 400),
      story: item.story.map((beat: unknown) => text(beat, 500)),
      visuals: text(item.visuals, 600),
      whyItFits: text(item.whyItFits, 600),
    };
  });
  if (new Set(ideas.map((c) => c.title.toLowerCase())).size !== 3)
    throw new Error("Give each concept a distinct title");
  return ideas;
}

export function pendingDraft(request: ConceptRequest) {
  return Boolean(
    request.storyboard &&
    !request.storyboard.image &&
    !request.sentAt &&
    !request.sending &&
    request.status === "drafting" &&
    !request.concepts.length,
  );
}

export function prepareBoard(
  request: ConceptRequest,
  concepts: Concept[],
  path: string,
) {
  if (!request.storyboard || !pendingDraft(request))
    throw new Error("Request has already changed");
  request.concepts = parseDraft(concepts);
  request.storyboard.image = path;
  request.storyboard.readyAt = new Date().toISOString();
  request.status = "review";
}

const time = (value?: string) => value?.slice(0, 19).replace("T", " ") ?? "";

// Match an untagged checkout only to the latest earlier request for that buyer.
export function crmRows(requests: ConceptRequest[], orders: PortalOrder[]) {
  const leads = requests
    .filter((r) => r.storyboard)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const paid = new Map<string, PortalOrder[]>();
  for (const order of orders) {
    if (order.demo || order.payment?.status === "awaiting") continue;
    const id =
      order.conceptId ??
      leads.find(
        (r) =>
          r.createdAt <= order.createdAt &&
          r.lead.email.toLowerCase() === order.client.email.toLowerCase(),
      )?.id;
    if (id) paid.set(id, [...(paid.get(id) ?? []), order]);
  }
  return leads.map((r) => {
    const board = r.storyboard!;
    const marks = r.followUps;
    const matches = paid.get(r.id) ?? [];
    const stage = matches.length
      ? "Paid"
      : r.sending
        ? "Sending"
        : !r.sentAt
          ? board.image
            ? "Review"
            : "Queued"
          : marks?.stopped
            ? "Stopped"
            : board.checkout
              ? "Checkout"
              : "Sent";
    const next = r.sending
      ? "Verify delivery"
      : !r.sentAt
        ? board.image
          ? "Approve in studio"
          : "Draft storyboard"
        : matches.length
          ? "Manage in portal"
          : marks?.stopped || !board.reminders || marks?.day10
            ? "No reminders"
            : !marks?.day2
              ? "Day 2 example"
              : !marks.day5
                ? "Day 5 order link"
                : "Day 10 final note";
    return [
      r.id,
      stage,
      next,
      time(r.createdAt),
      r.lead.website ?? "",
      r.lead.email,
      r.lead.phone ?? "",
      r.source?.channel ?? "",
      r.source?.campaign ?? "",
      time(board.readyAt),
      time(r.sentAt),
      board.reminders ? "Yes" : "No",
      time(marks?.day2),
      time(marks?.day5),
      time(marks?.day10),
      time(marks?.stopped?.at),
      time(board.checkout?.at),
      matches.find((m) => m.conceptChoice)?.conceptChoice ??
        board.checkout?.choice ??
        "",
      matches.map((m) => m.ref).join(", "),
      matches.reduce((sum, m) => sum + (m.amountCents ?? 0), 0) / 100,
    ];
  });
}
