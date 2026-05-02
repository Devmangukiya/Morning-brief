export function composeMorningBrief({ date = new Date(), news = [], papersByTopic = {}, editorsPick = null, style = "executive" }) {
  const dateLabel = new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
  const lines = [
    `# Morning Brief - ${dateLabel}`,
    "",
    "─────────────────────────",
    "",
    "## Top News Stories",
    ""
  ];

  if (news.length) {
    news.slice(0, 12).forEach((item, index) => {
      const source = item.source ?? (item.source_type === "hackernews" ? "Hacker News" : "News");
      const when = item.pubDate ?? item.created_at ?? "";
      const points = item.points !== undefined ? ` | ${item.points} HN points` : "";
      lines.push(`${index + 1}. [${item.title}](${item.link ?? item.url})`);
      lines.push(`   ${source}${when ? ` | ${formatDate(when)}` : ""}${points}`);
      if (item.snippet && style !== "bullet-only") lines.push(`   ${item.snippet}`);
    });
  } else {
    lines.push("_No news stories were fetched successfully._");
  }

  lines.push("", "## Research Papers", "");
  for (const [topic, papers] of Object.entries(papersByTopic)) {
    lines.push(`### ${topic}`, "");

    if (!papers.length) {
      lines.push("_No papers were selected for this topic._", "");
      continue;
    }

    papers.forEach((paper, index) => {
      const authors = (paper.authors ?? []).slice(0, 4).join(", ");
      const authorSuffix = (paper.authors ?? []).length > 4 ? " et al." : "";
      const score = paper.score !== undefined ? ` | score ${paper.score}` : "";
      lines.push(`${index + 1}. [${paper.title}](${paper.pdf_url ?? paper.url})`);
      lines.push(`   ${authors ? `${authors}${authorSuffix} | ` : ""}${paper.published_date ?? paper.year ?? "n.d."}${score}`);
      if (style !== "bullet-only") lines.push(`   ${paper.summary ?? paper.abstract ?? "No summary available."}`);
      lines.push("");
    });
  }

  lines.push("## Editor's Pick", "");
  if (editorsPick) {
    lines.push(`**[${editorsPick.title}](${editorsPick.pdf_url ?? editorsPick.url})**`);
    lines.push("");
    lines.push(editorsPick.summary ?? editorsPick.abstract ?? "No summary available.");
  } else {
    lines.push("_No editor's pick available._");
  }

  lines.push("", "## Quick Links", "");
  const links = [
    ...news.map((item) => ({ title: item.title, url: item.link ?? item.url })),
    ...Object.values(papersByTopic).flat().map((paper) => ({ title: paper.title, url: paper.pdf_url ?? paper.url }))
  ].filter((item) => item.title && item.url);

  for (const item of links) {
    lines.push(`- [${item.title}](${item.url})`);
  }

  return lines.join("\n");
}

function formatDate(value) {
  const timestamp = Date.parse(value);
  if (!timestamp) return value;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(timestamp));
}
