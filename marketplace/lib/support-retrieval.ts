import { supportKnowledge, type KnowledgeEntry } from "@/lib/support-knowledge";

type KnowledgeVector = { entry: KnowledgeEntry; vector: number[] };
type EmbeddingResponse = { data?: Array<{ index: number; embedding: number[] }> };

let knowledgeIndex: Promise<KnowledgeVector[]> | null = null;
const embeddingModel = () => process.env.OPENAI_MARKETPLACE_EMBEDDING_MODEL || "text-embedding-3-small";

async function requestEmbeddings(input: string[], apiKey: string): Promise<number[][]> {
  const response = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: embeddingModel(), input }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("Embedding service request failed.");

  const result = await response.json() as EmbeddingResponse;
  if (!Array.isArray(result.data) || result.data.length !== input.length) {
    throw new Error("Embedding service returned incomplete vectors.");
  }
  const ordered = [...result.data].sort((left, right) => left.index - right.index);
  if (ordered.some((item, index) => item.index !== index
    || !Array.isArray(item.embedding)
    || item.embedding.length === 0
    || !item.embedding.every((value) => Number.isFinite(value)))) {
    throw new Error("Embedding service returned invalid vectors.");
  }
  return ordered.map((item) => item.embedding);
}

async function getKnowledgeIndex(apiKey: string): Promise<KnowledgeVector[]> {
  if (!knowledgeIndex) {
    knowledgeIndex = requestEmbeddings(supportKnowledge.map((entry) => entry.content), apiKey)
      .then((vectors) => supportKnowledge.map((entry, index) => ({ entry, vector: vectors[index] })));
  }
  try {
    return await knowledgeIndex;
  } catch (error) {
    knowledgeIndex = null;
    throw error;
  }
}

function cosineSimilarity(left: number[], right: number[]): number {
  if (left.length !== right.length) return 0;
  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftMagnitude += left[index] ** 2;
    rightMagnitude += right[index] ** 2;
  }
  if (!leftMagnitude || !rightMagnitude) return 0;
  return dot / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

export type RetrievedAnswer = {
  title: string;
  href: string;
  excerpt: string;
  score: number;
};

export async function searchKnowledge(query: string, apiKey: string, limit = 3): Promise<RetrievedAnswer[]> {
  const [index, queryVector] = await Promise.all([
    getKnowledgeIndex(apiKey),
    requestEmbeddings([query], apiKey).then((vectors) => vectors[0]),
  ]);
  return index
    .map(({ entry, vector }) => ({
      title: entry.title,
      href: entry.href,
      excerpt: entry.content,
      score: cosineSimilarity(queryVector, vector),
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}
