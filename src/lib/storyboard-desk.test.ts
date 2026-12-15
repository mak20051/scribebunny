import { beforeAll, describe, expect, test, vi } from "vitest";
import { POST as requestIdeas } from "@/app/api/concepts/route";
import { POST as checkout } from "@/app/api/checkout/route";
import { GET as getImage } from "@/app/concepts/[id]/image/route";
import {
  getConceptRequest,
  listConceptRequests,
  publishedBoard,
  saveConcepts,
  sendConcepts,
  updateConceptRequest,
} from "@/lib/concepts";
import { send, sendCustomerEmail } from "@/lib/email";
import { describeOrder } from "@/lib/payments";
import {
  getPortalOrder,
  openPortal,
  openUpgrade,
  markPortalPaid,
} from "@/lib/portal";
import {
  sendProspectFollowUps,
  stopByProspect,
  stopByTeam,
} from "@/lib/prospect-follow-ups";
import {
  parseDraft,
  pendingDraft,
  prepareBoard,
  crmRows,
} from "@/lib/storyboard-desk";
import { putFile, storeConfigured } from "@/lib/store";

const stripeMock = vi.hoisted(() => ({ create: vi.fn(), retrieve: vi.fn() }));
vi.mock("stripe", () => ({
  default: class {
    checkout = { sessions: stripeMock };
  },
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));
vi.mock("@/lib/email", () => ({
  send: vi.fn(),
  sendCustomerEmail: vi.fn(),
  unsubscribeHeaders: (url: string) => ({ "List-Unsubscribe": url }),
}));

beforeAll(() => {
  expect(storeConfigured).toBe(false);
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_offline");
  vi.stubEnv("VERCEL_ENV", "development");
});

const post = (data: unknown) =>
  new Request("https://scribebunny.com/api/test", {
    method: "POST",
    body: JSON.stringify(data),
  });
const ideas = [1, 2, 3].map((n) => ({
  title: `Morning ${n}`,
  style: "Whiteboard",
  hook: "Coffee?",
  story: ["Open", "Pour", "Serve", "Enjoy"],
  visuals: "Ink",
  whyItFits: "Morning commuters",
}));
const elapsed = (sent: string, days: number) =>
  Date.parse(sent) + days * 86400000;
async function ready(email: string, reminders = true) {
  const data = {
    email,
    website: "bakery.example/orders?tracking=private",
    reminders,
    submissionId: crypto.randomUUID(),
  };
  expect((await requestIdeas(post(data))).status).toBe(200);
  expect((await requestIdeas(post(data))).status).toBe(200);
  const leads = (await listConceptRequests()).filter(
    (r) => r.lead.email === email,
  );
  expect(leads).toHaveLength(1);
  const lead = leads[0];
  expect(lead.lead.website).toBe("https://bakery.example/orders");
  expect(pendingDraft(lead)).toBe(true);
  const image = `storyboards/${lead.id}/sample.jpg`;
  await putFile(image, Buffer.from("sample"), "image/jpeg");
  return updateConceptRequest(lead.id, (current) =>
    prepareBoard(current, ideas, image),
  );
}

describe("website to paid video", () => {
  test.each(["+44 20 7946 0123", "020 7946 0123", "+1 (202) 555-0147", ""])(
    "keeps the optional phone in the studio alert and CRM as text (%s)",
    async (phone) => {
      const email = `${crypto.randomUUID()}@example.org`;
      vi.mocked(send).mockClear();
      expect(
        (await requestIdeas(post({ email, website: "bakery.example", phone })))
          .status,
      ).toBe(200);
      const lead = (await listConceptRequests()).find(
        (r) => r.lead.email === email,
      )!;
      expect(lead.lead.phone).toBe(phone);
      const row = crmRows([lead], [])[0];
      expect(row).toHaveLength(20);
      expect(row.slice(5, 8)).toEqual([email, phone, lead.source?.channel]);
      if (phone) expect(vi.mocked(send).mock.calls[0][0].html).toContain(phone);
      else expect(vi.mocked(send).mock.calls[0][0].html).not.toContain("tel:");
    },
  );
  test("rejects malformed phone input without storing a lead", async () => {
    const email = "invalid-phone@example.org";
    for (const phone of ["call me", "123", "=12345678", "1".repeat(20)]) {
      expect(
        (await requestIdeas(post({ email, website: "bakery.example", phone })))
          .status,
      ).toBe(400);
    }
    expect(
      (await listConceptRequests()).some((r) => r.lead.email === email),
    ).toBe(false);
  });
  test("rejects invalid requests, incomplete sketches and duplicate ideas", async () => {
    for (const website of [
      "http://localhost",
      "127.0.0.1",
      "file:///etc/passwd",
      "https://a:b@bakery.example",
      "",
    ]) {
      expect(
        (await requestIdeas(post({ website, email: "a@example.com" }))).status,
      ).toBe(400);
    }
    expect(() => parseDraft(ideas.slice(1))).toThrow();
    expect(() => parseDraft([ideas[0], ideas[0], ideas[2]])).toThrow();
    expect(() =>
      parseDraft([{ ...ideas[0], story: ["one"] }, ...ideas.slice(1)]),
    ).toThrow();
  });
  test("Vercel previews never register real leads", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    try {
      const result = await requestIdeas(
        post({ website: "bakery.example", email: "preview@example.org" }),
      );
      expect(await result.json()).toEqual({ ok: true, preview: true });
      expect(
        (await listConceptRequests()).some(
          (r) => r.lead.email === "preview@example.org",
        ),
      ).toBe(false);
    } finally {
      vi.stubEnv("VERCEL_ENV", "development");
    }
  });
  test("review gates artwork, delivery is exclusive, and a failed send is retryable", async () => {
    const lead = await ready("review@example.org", false);
    const { id } = lead;
    const image = (key: string) =>
      getImage(new Request(`https://example.org/image?k=${key}`), {
        params: Promise.resolve({ id }),
      });
    expect((await image("wrong")).status).toBe(404);
    expect(() => prepareBoard(lead, ideas, "other")).toThrow();
    vi.mocked(sendCustomerEmail).mockRejectedValueOnce(new Error("SMTP down"));
    await expect(sendConcepts(id)).rejects.toThrow("SMTP down");
    expect((await getConceptRequest(id))?.published).toBeUndefined();
    vi.mocked(sendCustomerEmail).mockClear();
    const results = await Promise.allSettled([
      sendConcepts(id),
      sendConcepts(id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(sendCustomerEmail).toHaveBeenCalledOnce();
    const sent = (await getConceptRequest(id))!;
    const key = sent.published!.key;
    expect(vi.mocked(sendCustomerEmail).mock.calls[0][0].html).toContain(
      `/concepts/${id}/storyboard?k=${key}`,
    );
    expect((await image(key)).status).toBe(200);
    expect((await image("x".repeat(32))).status).toBe(404);
    expect(await publishedBoard("C-DEADBEEF", key)).toBeNull();
    await expect(saveConcepts(id, ideas)).rejects.toThrow();
    expect(
      (await sendProspectFollowUps(elapsed(sent.sentAt!, 2))).sent,
    ).not.toContain(`${id} day2`);
  });
  test("follows up at most once on days 2, 5 and 10, honoring a stop", async () => {
    const lead = await ready("yes@example.org");
    const sent = await sendConcepts(lead.id);
    const other = await sendConcepts((await ready("stopped@example.org")).id);
    await stopByTeam(other.id);
    for (const day of [2, 5, 10]) {
      const now = elapsed(sent.sentAt!, day) + 1000;
      const runs = await Promise.all([
        sendProspectFollowUps(now),
        sendProspectFollowUps(now),
      ]);
      expect(runs.flatMap((r) => r.sent)).toEqual([`${lead.id} day${day}`]);
      expect(
        vi.mocked(sendCustomerEmail).mock.calls.at(-1)?.[0].headers,
      ).toHaveProperty("List-Unsubscribe");
    }
  });
  test("the unsubscribe key stops the remaining two messages", async () => {
    const { id } = await ready("stop@example.org");
    const sent = await sendConcepts(id);
    await sendProspectFollowUps(elapsed(sent.sentAt!, 2));
    const key = (await getConceptRequest(id))!.followUps!.stopKey!;
    expect(await stopByProspect(id, "wrong")).toBe(false);
    expect(await stopByProspect(id, key)).toBe(true);
    for (const day of [5, 10]) {
      expect(
        (await sendProspectFollowUps(elapsed(sent.sentAt!, day))).sent,
      ).not.toContain(`${id} day${day}`);
    }
  });
  test("cannot send a superseded illustration or another reviewer's edits", async () => {
    const draft = await ready("changed@example.org", false);
    await expect(saveConcepts(draft.id, ideas, "old.jpg")).rejects.toThrow();
    await saveConcepts(
      draft.id,
      ideas.map((c) => ({ ...c, hook: "New opening" })),
      draft.storyboard?.image,
    );
    await expect(sendConcepts(draft.id, draft)).rejects.toThrow();
    expect((await getConceptRequest(draft.id))?.sentAt).toBeUndefined();
  });
  test("checks the approved selection, charges server prices and carries the credit once", async () => {
    const lead = await ready("buyer@example.org");
    const sent = await sendConcepts(lead.id);
    const selection = { id: lead.id, choice: 2, key: sent.published!.key };
    for (const storyboard of [
      { ...selection, choice: 0 },
      { ...selection, choice: 4 },
      { ...selection, key: "wrong" },
    ])
      expect(
        (await checkout(post({ packageId: "single", storyboard }))).status,
      ).toBe(400);
    expect(stripeMock.create).not.toHaveBeenCalled();
    stripeMock.create.mockResolvedValue({
      url: "https://checkout.example/test",
    });
    expect(
      (
        await checkout(
          post({ packageId: "single", storyboard: selection, amount: 1 }),
        )
      ).status,
    ).toBe(200);
    const session = stripeMock.create.mock.calls[0][0];
    expect(session.line_items[0].price_data.unit_amount).toBe(29900);
    expect(session.metadata.concept_title).toBe("Morning 2");
    expect(JSON.stringify(session)).not.toContain(selection.key);
    stripeMock.retrieve.mockResolvedValue({
      ...session,
      id: "cs_12345678",
      created: 1700000000,
      payment_status: "paid",
      amount_total: 29900,
    });
    const paid = await openPortal(await describeOrder("cs_12345678"));
    expect(paid.conceptId).toBe(lead.id);
    expect(paid.topic).toBe("Morning 2");
    expect(
      (await sendProspectFollowUps(elapsed(sent.sentAt!, 2))).sent,
    ).toEqual([]);
    await expect(openUpgrade(paid)).rejects.toThrow();
    paid.status = "complete";
    const [first, second] = await Promise.all([
      openUpgrade(paid),
      openUpgrade(paid),
    ]);
    expect(first.clientKey).toBe(second.clientKey);
    expect(first.amountCents).toBe(90000);
    expect(first.videos).toHaveLength(4);
    expect(crmRows([sent], [paid, first])[0][19]).toBe(299);
    await markPortalPaid(first.ref, { method: "stripe" });
    const upgraded = (await getPortalOrder(first.ref))!;
    expect(crmRows([sent], [paid, upgraded])[0][19]).toBe(1199);
    expect((await openUpgrade(paid)).payment?.status).toBe("paid");
    await expect(
      openUpgrade({ ...upgraded, status: "complete" }),
    ).rejects.toThrow();
  });
});
