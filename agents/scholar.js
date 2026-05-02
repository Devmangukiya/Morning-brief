import { fetchJson, withTimeout } from "../lib/http.js";
import { primaryAcademicQuery } from "../pipeline/topics.js";

const SEMANTIC_SCHOLAR_ENDPOINT = "https://api.semanticscholar.org/graph/v1/paper/search";

export async function fetchSemanticScholar(topic, sortBy = "year", limit = 8) {
  const params = new URLSearchParams({
    query: primaryAcademicQuery(topic),
    limit: String(limit),
    fields: "title,abstract,year,citationCount,url,externalIds,authors"
  });
  const timeout = withTimeout();

  try {
    const data = await fetchJson(`${SEMANTIC_SCHOLAR_ENDPOINT}?${params}`, { signal: timeout.signal });
    const papers = (data.data ?? []).map((paper) => ({
      source: "semantic_scholar",
      topic,
      title: paper.title ?? "",
      abstract: paper.abstract ?? "",
      authors: (paper.authors ?? []).map((author) => author.name).filter(Boolean),
      year: paper.year,
      citationCount: paper.citationCount ?? 0,
      url: paper.url,
      doi: paper.externalIds?.DOI,
      arxiv_id: paper.externalIds?.ArXiv
    }));

    return papers.sort((a, b) => {
      if (sortBy === "citationCount") return (b.citationCount ?? 0) - (a.citationCount ?? 0);
      return (b.year ?? 0) - (a.year ?? 0);
    });
  } finally {
    timeout.cancel();
  }
}
