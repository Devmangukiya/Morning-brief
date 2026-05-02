import { fetchText, withTimeout } from "../lib/http.js";
import { getTag, splitBlocks, stripTags } from "../lib/xml.js";

const GOOGLE_NEWS_ENDPOINT = "https://news.google.com/rss/search";

export async function fetchGoogleNewsRss(topic) {
  const params = new URLSearchParams({
    q: topic,
    hl: "en",
    gl: "US",
    ceid: "US:en"
  });
  const timeout = withTimeout();

  try {
    const xml = await fetchText(`${GOOGLE_NEWS_ENDPOINT}?${params}`, { signal: timeout.signal });
    return splitBlocks(xml, "item").map((item) => ({
      source_type: "google_news",
      topic,
      title: stripTags(getTag(item, "title")),
      link: stripTags(getTag(item, "link")),
      pubDate: stripTags(getTag(item, "pubDate")),
      source: stripTags(getTag(item, "source")),
      snippet: stripTags(getTag(item, "description"))
    }));
  } finally {
    timeout.cancel();
  }
}
