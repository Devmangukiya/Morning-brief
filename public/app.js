const form = document.querySelector("#brief-form");
const topicsInput = document.querySelector("#topics");
const styleSelect = document.querySelector("#digest-style");
const runButton = document.querySelector("#run-button");
const copyButton = document.querySelector("#copy-button");
const statusLabel = document.querySelector("#status-label");
const resultTitle = document.querySelector("#result-title");
const stats = document.querySelector("#stats");
const emptyState = document.querySelector("#empty-state");
const loadingState = document.querySelector("#loading-state");
const errorState = document.querySelector("#error-state");
const tabs = [...document.querySelectorAll(".tab")];
const panels = {
  digest: document.querySelector("#tab-digest"),
  news: document.querySelector("#tab-news"),
  papers: document.querySelector("#tab-papers"),
  links: document.querySelector("#tab-links")
};

let currentResult = null;
let activeTab = "digest";

loadPreferences();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await runBrief();
});

copyButton.addEventListener("click", async () => {
  if (!currentResult?.markdown) return;
  await navigator.clipboard.writeText(currentResult.markdown);
  statusLabel.textContent = "Copied";
});

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    activeTab = tab.dataset.tab;
    showActiveTab();
  });
});

async function loadPreferences() {
  try {
    const response = await fetch("/api/preferences");
    const prefs = await response.json();
    topicsInput.value = (prefs.topics ?? []).join(", ");
    styleSelect.value = prefs.digest_style ?? "executive";
  } catch {
    topicsInput.value = "AI, neuroscience, quantum computing";
  }
}

async function runBrief() {
  setLoading(true);
  setError("");

  try {
    const response = await fetch("/api/brief", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topics: topicsInput.value,
        digestStyle: styleSelect.value
      })
    });

    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Brief run failed");

    currentResult = result;
    renderResult(result);
    statusLabel.textContent = result.failures?.length ? "Completed with source failures" : "Completed";
    resultTitle.textContent = `Brief for ${result.topics.join(", ")}`;
    copyButton.disabled = false;
  } catch (error) {
    setError(error.message ?? "Unable to run brief");
    statusLabel.textContent = "Failed";
  } finally {
    setLoading(false);
  }
}

function renderResult(result) {
  emptyState.classList.add("hidden");
  renderStats(result);
  panels.digest.innerHTML = `<article class="digest">${markdownToHtml(result.markdown)}</article>${renderFailures(result.failures)}`;
  panels.news.innerHTML = renderNews(result.news ?? []);
  panels.papers.innerHTML = renderPapers(result.papersByTopic ?? {});
  panels.links.innerHTML = renderLinks(result);
  showActiveTab();
}

function renderStats(result) {
  const paperCount = Object.values(result.papersByTopic ?? {}).flat().length;
  stats.innerHTML = [
    ["Topics", result.topics?.length ?? 0],
    ["News", result.news?.length ?? 0],
    ["Papers", paperCount],
    ["Failures", result.failures?.length ?? 0]
  ].map(([label, value]) => `<span class="stat">${label}: ${value}</span>`).join("");
}

function renderNews(items) {
  if (!items.length) return `<div class="empty-state"><h3>No news stories returned</h3></div>`;
  return `<div class="item-list">${items.slice(0, 24).map((item) => `
    <article class="item">
      <h3><a href="${escapeAttr(item.link ?? item.url)}" target="_blank" rel="noreferrer">${escapeHtml(item.title)}</a></h3>
      <p class="meta">${escapeHtml(item.source ?? item.source_type ?? "News")} ${item.points ? ` | ${item.points} HN points` : ""}</p>
      ${item.snippet ? `<p>${escapeHtml(item.snippet)}</p>` : ""}
    </article>
  `).join("")}</div>${renderFailures(currentResult?.failures ?? [])}`;
}

function renderPapers(papersByTopic) {
  const sections = Object.entries(papersByTopic).map(([topic, papers]) => `
    <section class="item-list">
      <h3>${escapeHtml(topic)}</h3>
      ${papers.length ? papers.map((paper) => `
        <article class="item">
          <h3><a href="${escapeAttr(paper.pdf_url ?? paper.url ?? "#")}" target="_blank" rel="noreferrer">${escapeHtml(paper.title)}</a></h3>
          <p class="meta">${escapeHtml((paper.authors ?? []).slice(0, 4).join(", ") || "Unknown authors")} | Score ${paper.score ?? "n/a"}</p>
          <p>${escapeHtml(paper.summary ?? paper.abstract ?? "No summary available.")}</p>
        </article>
      `).join("") : `<article class="item"><p>No papers selected for this topic.</p></article>`}
    </section>
  `);

  return sections.join("");
}

function renderLinks(result) {
  const links = [
    ...(result.news ?? []).map((item) => ({ title: item.title, url: item.link ?? item.url })),
    ...Object.values(result.papersByTopic ?? {}).flat().map((paper) => ({ title: paper.title, url: paper.pdf_url ?? paper.url }))
  ].filter((item) => item.title && item.url);

  if (!links.length) return `<div class="empty-state"><h3>No links available</h3></div>`;
  return `<ul class="quick-links">${links.map((item) => `
    <li><a href="${escapeAttr(item.url)}" target="_blank" rel="noreferrer">${escapeHtml(item.title)}</a></li>
  `).join("")}</ul>`;
}

function renderFailures(failures = []) {
  if (!failures.length) return "";
  return `<section class="failure-list">
    <h3>Source Failures</h3>
    <ul>${failures.map((failure) => `<li>${escapeHtml(failure.source)}: ${escapeHtml(failure.error)}</li>`).join("")}</ul>
  </section>`;
}

function markdownToHtml(markdown = "") {
  const lines = markdown.split("\n");
  const html = [];
  let listOpen = false;

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      if (listOpen) {
        html.push("</ul>");
        listOpen = false;
      }
      continue;
    }

    if (line.startsWith("# ")) {
      if (listOpen) html.push("</ul>");
      listOpen = false;
      html.push(`<h1>${inlineMarkdown(line.slice(2))}</h1>`);
    } else if (line.startsWith("## ")) {
      if (listOpen) html.push("</ul>");
      listOpen = false;
      html.push(`<h2>${inlineMarkdown(line.slice(3))}</h2>`);
    } else if (line.startsWith("### ")) {
      if (listOpen) html.push("</ul>");
      listOpen = false;
      html.push(`<h3>${inlineMarkdown(line.slice(4))}</h3>`);
    } else if (/^[-*]\s+/.test(line)) {
      if (!listOpen) {
        html.push("<ul>");
        listOpen = true;
      }
      html.push(`<li>${inlineMarkdown(line.replace(/^[-*]\s+/, ""))}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (!listOpen) {
        html.push("<ul>");
        listOpen = true;
      }
      html.push(`<li>${inlineMarkdown(line.replace(/^\d+\.\s+/, ""))}</li>`);
    } else if (!line.startsWith("──")) {
      if (listOpen) {
        html.push("</ul>");
        listOpen = false;
      }
      html.push(`<p>${inlineMarkdown(line)}</p>`);
    }
  }

  if (listOpen) html.push("</ul>");
  return html.join("");
}

function inlineMarkdown(value) {
  return escapeHtml(value)
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => `<a href="${escapeAttr(url)}" target="_blank" rel="noreferrer">${label}</a>`);
}

function showActiveTab() {
  tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === activeTab));
  Object.entries(panels).forEach(([name, panel]) => {
    panel.classList.toggle("hidden", name !== activeTab || !currentResult);
  });
}

function setLoading(isLoading) {
  runButton.disabled = isLoading;
  runButton.textContent = isLoading ? "Running..." : "Run Brief";
  loadingState.classList.toggle("hidden", !isLoading);
  if (isLoading) {
    emptyState.classList.add("hidden");
    Object.values(panels).forEach((panel) => panel.classList.add("hidden"));
    statusLabel.textContent = "Running";
  }
}

function setError(message) {
  errorState.textContent = message;
  errorState.classList.toggle("hidden", !message);
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value = "") {
  return escapeHtml(value).replace(/`/g, "&#96;");
}
