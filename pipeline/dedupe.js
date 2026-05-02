export function dedupePapers(papers) {
  const seen = new Map();

  for (const paper of papers) {
    const key = dedupeKey(paper);
    if (!key) continue;

    if (!seen.has(key)) {
      seen.set(key, paper);
      continue;
    }

    const existing = seen.get(key);
    seen.set(key, mergePaper(existing, paper));
  }

  return [...seen.values()];
}

function dedupeKey(paper) {
  if (paper.doi) return `doi:${normalize(paper.doi)}`;
  if (paper.arxiv_id) return `arxiv:${normalize(paper.arxiv_id)}`;
  if (paper.url) return `url:${normalize(paper.url)}`;
  if (paper.title) return `title:${normalize(paper.title)}`;
  return "";
}

function mergePaper(a, b) {
  return {
    ...a,
    ...Object.fromEntries(Object.entries(b).filter(([, value]) => value !== undefined && value !== "")),
    abstract: longest(a.abstract, b.abstract),
    authors: [...new Set([...(a.authors ?? []), ...(b.authors ?? [])])],
    citationCount: Math.max(a.citationCount ?? 0, b.citationCount ?? 0),
    sources: [...new Set([a.source, b.source, ...(a.sources ?? []), ...(b.sources ?? [])].filter(Boolean))]
  };
}

function longest(a = "", b = "") {
  return b.length > a.length ? b : a;
}

function normalize(value) {
  return String(value).toLowerCase().trim().replace(/\s+/g, " ");
}
