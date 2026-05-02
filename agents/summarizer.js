const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-4-maverick-17b-128e-instruct";

export async function summarizePapers(papers, { dryRun = false, apiKey = process.env.GROQ_API_KEY } = {}) {
  if (dryRun || !apiKey) {
    return papers.map((paper) => ({
      ...paper,
      summary: fallbackSummary(paper, dryRun ? "Dry run" : "Missing GROQ_API_KEY")
    }));
  }

  return mapLimit(papers, 3, async (paper) => ({
    ...paper,
    summary: await summarizePaper(paper, apiKey)
  }));
}

export async function selectEditorsPick(papers, { dryRun = false, apiKey = process.env.GROQ_API_KEY } = {}) {
  if (!papers.length) return null;
  if (dryRun || !apiKey) return papers[0];

  const candidates = papers.slice(0, 10).map((paper, index) => ({
    index,
    title: paper.title,
    topic: paper.topic,
    score: paper.score,
    summary: paper.summary
  }));

  try {
    const response = await groqChat(apiKey, [
      {
        role: "system",
        content: "Select the single most important research paper for a morning research brief. Return only the zero-based index."
      },
      {
        role: "user",
        content: JSON.stringify(candidates, null, 2)
      }
    ], 32);
    const index = Number.parseInt(response, 10);
    return Number.isInteger(index) && papers[index] ? papers[index] : papers[0];
  } catch {
    return papers[0];
  }
}

async function summarizePaper(paper, apiKey) {
  try {
    return await groqChat(apiKey, [
      {
        role: "system",
        content: "You are a research paper summarizer. Be concise, precise, and use plain English. No jargon unless unavoidable."
      },
      {
        role: "user",
        content: `Summarize this paper in 3 sentences. Focus on: (1) core contribution, (2) method, (3) impact.\n\nTitle: ${paper.title}\nAbstract: ${paper.abstract || "No abstract available."}`
      }
    ], 512);
  } catch (error) {
    return fallbackSummary(paper, `Groq error: ${error.message}`);
  }
}

async function groqChat(apiKey, messages, maxTokens) {
  const response = await fetch(GROQ_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0.3,
      max_tokens: maxTokens,
      messages
    })
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

function fallbackSummary(paper, reason) {
  const abstract = paper.abstract || "No abstract was provided by the source.";
  const compact = abstract.replace(/\s+/g, " ").slice(0, 420);
  return `[${reason}] ${compact}${abstract.length > 420 ? "..." : ""}`;
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function run() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}
