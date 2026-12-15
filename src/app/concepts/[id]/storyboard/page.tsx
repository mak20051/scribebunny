import { notFound } from "next/navigation";
import { Storyboard } from "@/components/storyboard";
import { publishedBoard } from "@/lib/concepts";

export const metadata = {
  title: "Your private storyboard | Scribebunny",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default async function StoryboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { id } = await params;
  const { k = "" } = await searchParams;
  const result = await publishedBoard(id, k);
  if (!result) notFound();
  const { concepts } = result.board;
  return <Storyboard concepts={concepts} access={{ id, key: k }} />;
}
