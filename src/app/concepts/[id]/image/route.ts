import { memberForKey } from "@/lib/access";
import { getConceptRequest, publishedBoard } from "@/lib/concepts";
import { readFile } from "@/lib/store";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const k = new URL(request.url).searchParams.get("k") ?? "";
  const approved = await publishedBoard(id, k);
  const path =
    approved?.board.image ??
    (k && (await memberForKey(k))
      ? (await getConceptRequest(id))?.storyboard?.image
      : undefined);
  const file = path ? await readFile(path) : null;
  if (!file) return new Response(null, { status: 404 });
  return new Response(file.stream, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
