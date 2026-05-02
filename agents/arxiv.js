import { fetchText, withTimeout } from "../lib/http.js";
import { getAttr, getTag, getTags, splitBlocks, stripTags } from "../lib/xml.js";
import { buildArxivQuery } from "../pipeline/topics.js";

const ARXIV_ENDPOINT = "https://export.arxiv.org/api/query";

export async function fetchArxiv(topic, maxResults = 10) {
  const params = new URLSearchParams({
    search_query: buildArxivQuery(topic),
    start: "0",
    max_results: String(maxResults),
    sortBy: "submittedDate",
    sortOrder: "descending"
  });
  const timeout = withTimeout(60000);

  try {
    const xml = await fetchText(`${ARXIV_ENDPOINT}?${params}`, { signal: timeout.signal });
    return splitBlocks(xml, "entry").map((entry) => {
      const id = getTag(entry, "id");
      const pdfUrl = [...entry.matchAll(/<link[^>]+>/gi)]
        .map((match) => match[0])
        .find((link) => /title=["']pdf["']/i.test(link));

      return {
        source: "arxiv",
        topic,
        title: stripTags(getTag(entry, "title")),
        abstract: stripTags(getTag(entry, "summary")),
        authors: getTags(entry, "name"),
        url: id,
        pdf_url: pdfUrl ? getAttr(pdfUrl, "link", "href") : id.replace("/abs/", "/pdf/"),
        published_date: getTag(entry, "published"),
        updated_date: getTag(entry, "updated"),
        arxiv_id: id.split("/").pop(),
        doi: getTag(entry, "arxiv:doi")
      };
    });
  } finally {
    timeout.cancel();
  }
}
