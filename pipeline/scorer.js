import { buildRelevanceMatchers, normalizeText } from "./topics.js";

export function scorePapers(papers, topic) {
  const now = Date.now();
  const maxCitations = Math.max(1, ...papers.map((paper) => paper.citationCount ?? 0));

  return papers.map((paper) => {
    const recencyWeight = recencyScore(paper, now);
    const citationWeight = Math.min(1, (paper.citationCount ?? 0) / maxCitations);
    const relevanceWeight = relevanceScore(paper, topic);
    const score = (recencyWeight * 0.3) + (citationWeight * 0.2) + (relevanceWeight * 0.5);

    return {
      ...paper,
      score: Number(score.toFixed(4)),
      score_breakdown: {
        recency: Number(recencyWeight.toFixed(3)),
        citations: Number(citationWeight.toFixed(3)),
        relevance: Number(relevanceWeight.toFixed(3))
      }
    };
  })
    .filter((paper) => paper.score_breakdown.relevance >= 0.35)
    .sort((a, b) => b.score - a.score);
}

export function rankNews(newsItems) {
  return [...newsItems].sort((a, b) => {
    const aTime = Date.parse(a.pubDate ?? a.created_at ?? "") || 0;
    const bTime = Date.parse(b.pubDate ?? b.created_at ?? "") || 0;
    const aPoints = a.points ?? 0;
    const bPoints = b.points ?? 0;
    return (bTime + bPoints * 3600000) - (aTime + aPoints * 3600000);
  });
}

function recencyScore(paper, now) {
  const rawDate = paper.published_date ?? paper.updated_date ?? (paper.year ? `${paper.year}-01-01` : "");
  const published = Date.parse(rawDate);
  if (!published) return 0.2;

  const ageDays = Math.max(0, (now - published) / 86400000);
  if (ageDays <= 7) return 1;
  if (ageDays <= 30) return 0.85;
  if (ageDays <= 180) return 0.65;
  if (ageDays <= 365) return 0.45;
  return Math.max(0.1, 1 / Math.log10(ageDays + 10));
}

function relevanceScore(paper, topic) {
  const title = normalizeText(paper.title ?? "");
  const abstract = normalizeText(paper.abstract ?? "");
  const body = `${title} ${abstract}`;
  const matchers = buildRelevanceMatchers(topic);
  if (!matchers.length) return 0;

  let best = 0;

  for (const matcher of matchers) {
    const titleMatch = containsTerm(title, matcher) ? 0.55 : 0;
    const abstractMatch = containsTerm(abstract, matcher) ? 0.35 : 0;
    const tokenCoverage = matcher.tokens.length
      ? matcher.tokens.filter((token) => containsWholeToken(body, token)).length / matcher.tokens.length
      : 0;

    best = Math.max(best, titleMatch + abstractMatch + tokenCoverage * 0.25);
  }

  return Math.min(1, best);
}

function containsTerm(text, matcher) {
  if (matcher.isPhrase) return text.includes(matcher.normalized);
  return containsWholeToken(text, matcher.normalized);
}

function containsWholeToken(text, token) {
  if (!token) return false;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\s)${escaped}(\\s|$)`).test(text);
}
