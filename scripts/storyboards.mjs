import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";

function connect() {
  const dir = mkdtempSync(join(tmpdir(), "sb-board-"));
  const path = join(dir, ".env");
  try {
    execFileSync(
      "vercel",
      [
        "env",
        "pull",
        path,
        "--project",
        "scribebunny",
        "--environment",
        "preview",
        "--yes",
      ],
      { stdio: "pipe" },
    );
    const token = parseEnv(readFileSync(path, "utf8")).BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("ScribeBunny storage is unavailable");
    process.env.BLOB_READ_WRITE_TOKEN = token;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const [action, id, jsonPath, imagePath] = process.argv.slice(2);
if (!["status", "queue", "prepare", "crm"].includes(action))
  throw new Error(
    "Use status, queue, crm or prepare <id> <ideas.json> <image>",
  );
if (process.env.BLOB_READ_WRITE_TOKEN === undefined) connect();
const { storeConfigured, listPaths, readJson, putFile, updateJson } =
  await import("../src/lib/store.ts");
const { parseDraft, pendingDraft, prepareBoard, crmRows } =
  await import("../src/lib/storyboard-desk.ts");
if (!storeConfigured) throw new Error("Private storage is unavailable");

async function records(folder) {
  const paths = (await listPaths(folder)).filter((path) =>
    path.endsWith(".json"),
  );
  const results = [];
  for (let i = 0; i < paths.length; i += 10) {
    const batch = await Promise.all(
      paths.slice(i, i + 10).map((path) => readJson(path)),
    );
    for (const doc of batch) if (doc?.value) results.push(doc.value);
  }
  return results;
}

if (action === "prepare") {
  if (!/^C-[A-Z0-9]{8}$/.test(id)) throw new Error("Bad request ID");
  const key = `concepts/${id}.json`;
  const request = (await readJson(key))?.value;
  if (!request || !pendingDraft(request))
    throw new Error("No pending storyboard for this ID");
  const ideas = parseDraft(JSON.parse(readFileSync(jsonPath, "utf8")));
  const sharp = (await import("sharp")).default;
  const { data, info } = await sharp(readFileSync(imagePath), {
    limitInputPixels: 25000000,
  })
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer({ resolveWithObject: true });
  if (info.width < 900 || info.height < 600 || data.length > 2000000)
    throw new Error("Check image resolution or file size");
  const path = `storyboards/${id}/${crypto.randomUUID()}.jpg`;
  await putFile(path, data, "image/jpeg");
  await updateJson(key, (current) => prepareBoard(current, ideas, path));
  console.log(id, "ready for studio review");
} else {
  const boards = (await records("concepts/")).filter((r) => r.storyboard);
  if (action === "status")
    console.log(
      "Connected.",
      boards.length,
      "storyboard requests,",
      boards.filter(pendingDraft).length,
      "pending",
    );
  if (action === "queue")
    console.log(
      JSON.stringify(
        boards
          .filter(pendingDraft)
          .map((r) => ({
            id: r.id,
            requested: r.createdAt,
            website: r.lead.website,
            brief: r.lead.details,
          }))
          .sort((a, b) => a.requested.localeCompare(b.requested)),
      ),
    );
  if (action === "crm")
    console.log(
      JSON.stringify(
        boards.length ? crmRows(boards, await records("orders/")) : [],
      ),
    );
}
