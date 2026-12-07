import { NextResponse } from "next/server";
import { searchKnowledge } from "@/lib/support-retrieval";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() || "";
  if (query.length < 2 || query.length > 200) {
    return NextResponse.json({ error: "Enter a question using 2 to 200 characters." }, { status: 400 });
  }

  const apiKey = process.env.OPENAI_MARKETPLACE_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "KABHI’s FAQ search is not configured yet. Please use the contact page instead." }, { status: 503 });
  }

  try {
    const results = await searchKnowledge(query, apiKey, 5);
    return NextResponse.json({
      results: results
        .filter((result) => result.score >= 0.18)
        .map(({ title, href, excerpt }) => ({ title, href, excerpt })),
    });
  } catch {
    console.error("Marketplace FAQ knowledge retrieval failed.");
    return NextResponse.json({ error: "KABHI’s FAQ search is temporarily unavailable. Please try again shortly." }, { status: 502 });
  }
}
