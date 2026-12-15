"use server";

import { revalidatePath } from "next/cache";
import { putFile } from "@/lib/store";
import { memberForKey, newKey } from "@/lib/access";
import {
  autoDraftOn,
  CONCEPT_STYLES,
  draftConcepts,
  saveConcepts,
  updateConceptRequest,
  getConceptRequest,
  sendConcepts,
  type Concept,
} from "@/lib/concepts";
import { stopByTeam } from "@/lib/prospect-follow-ups";

function field(formData: FormData, name: string, max: number) {
  return String(formData.get(name) ?? "")
    .trim()
    .slice(0, max);
}

/** Server actions are public endpoints, so every one re-checks the team key. */
async function authorize(formData: FormData) {
  const id = field(formData, "id", 20);
  if (
    !/^C-[A-Z0-9]{8}$/.test(id) ||
    !(await memberForKey(field(formData, "k", 64)))
  ) {
    throw new Error("This review link is not allowed to do that.");
  }
  return id;
}

function readConcepts(formData: FormData): Concept[] {
  return [0, 1, 2].map((index) => {
    const style = field(formData, `style-${index}`, 40);
    return {
      title: field(formData, `title-${index}`, 120),
      style: CONCEPT_STYLES.includes(style as never) ? style : "2D animation",
      hook: field(formData, `hook-${index}`, 400),
      story: field(formData, `story-${index}`, 3000)
        .split("\n")
        .map((beat) => beat.replace(/^(?:[-•]|\d+[.)])\s+/, "").trim())
        .filter(Boolean),
      visuals: field(formData, `visuals-${index}`, 600),
      whyItFits: field(formData, `why-${index}`, 600),
    };
  });
}

export async function saveConceptsAction(formData: FormData) {
  const id = await authorize(formData);
  await saveConcepts(id, readConcepts(formData), field(formData, "image", 200));
  revalidatePath(`/concepts/${id}`);
}

export async function sendConceptsAction(formData: FormData) {
  const id = await authorize(formData);
  const concepts = readConcepts(formData);
  const reviewed = await saveConcepts(
    id,
    concepts,
    field(formData, "image", 200),
  );
  const incomplete = concepts.some(
    (concept) => !concept.title || !concept.hook || !concept.story.length,
  );
  if (incomplete) {
    throw new Error("Every concept needs a title, a hook, and a story.");
  }
  await sendConcepts(id, reviewed);
  revalidatePath(`/concepts/${id}`);
}

export async function uploadBoardAction(formData: FormData) {
  const id = await authorize(formData);
  const request = await getConceptRequest(id);
  const file = formData.get("board");
  if (
    !request?.storyboard ||
    request.sentAt ||
    request.sending ||
    !(file instanceof File) ||
    file.size > 900000 ||
    file.type !== "image/jpeg"
  ) {
    throw new Error("Use a JPEG under 900 KB on an unpublished request.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])))
    throw new Error("Invalid JPEG");
  const path = `storyboards/${id}/${newKey()}.jpg`;
  await putFile(path, bytes, "image/jpeg");
  await updateConceptRequest(id, (current) => {
    if (
      !current.storyboard ||
      current.sentAt ||
      current.sending ||
      current.storyboard.image !== request.storyboard?.image
    )
      throw new Error("The storyboard has changed. Reload to review it.");
    current.storyboard.image = path;
    current.storyboard.readyAt = new Date().toISOString();
    current.status = "review";
  });
  revalidatePath(`/concepts/${id}`);
}

export async function redraftConceptsAction(formData: FormData) {
  const id = await authorize(formData);
  if (!autoDraftOn()) throw new Error("Automatic drafting is paused.");
  await draftConcepts(id);
  revalidatePath(`/concepts/${id}`);
}

/** The prospect replied or booked a call: no more reminders. */
export async function stopFollowUpsAction(formData: FormData) {
  const id = await authorize(formData);
  const member = await memberForKey(field(formData, "k", 64));
  await stopByTeam(id, member?.email);
  revalidatePath(`/concepts/${id}`);
}
