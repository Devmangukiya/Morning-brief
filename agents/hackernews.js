import { fetchJson, withTimeout } from "../lib/http.js";

const HN_ENDPOINT = "https://hn.algolia.com/api/v1/search";

export async function fetchHackerNewsAlgolia(topic, hitsPerPage = 5) {
  const params = new URLSearchParams({
    query: topic,
    tags: "story",
    hitsPerPage: String(hitsPerPage)
  });
  const timeout = withTimeout();

  try {
    const data = await fetchJson(`${HN_ENDPOINT}?${params}`, { signal: timeout.signal });
    return (data.hits ?? []).map((hit) => ({
      source_type: "hackernews",
      topic,
      title: hit.title ?? hit.story_title ?? "",
      url: hit.url ?? `https://news.ycombinator.com/item?id=${hit.objectID}`,
      points: hit.points ?? 0,
      created_at: hit.created_at,
      hn_id: hit.objectID
    }));
  } finally {
    timeout.cancel();
  }
}
