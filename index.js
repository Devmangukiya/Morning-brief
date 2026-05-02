#!/usr/bin/env node
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import chalk from "chalk";
import { fetchArxiv } from "./agents/arxiv.js";
import { fetchGoogleNewsRss } from "./agents/news.js";
import { fetchSemanticScholar } from "./agents/scholar.js";
import { fetchHackerNewsAlgolia } from "./agents/hackernews.js";
import { selectEditorsPick, summarizePapers } from "./agents/summarizer.js";
import { dedupePapers } from "./pipeline/dedupe.js";
import { rankNews, scorePapers } from "./pipeline/scorer.js";
import { composeMorningBrief } from "./pipeline/composer.js";
import { printDigest } from "./delivery/terminal.js";
import { saveMarkdown } from "./delivery/markdown.js";
import { postWebhook } from "./delivery/webhook.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export async function runMorningBrief(options = {}) {
  const prefs = await loadPrefs();
  const topics = options.topics?.length ? options.topics : prefs.topics;
  const maxPapersPerTopic = Number(options.maxPapersPerTopic ?? prefs.max_papers_per_topic ?? 5);
  const failures = [];

  const fetchJobs = topics.flatMap((topic) => [
    job(`arxiv:${topic}`, () => fetchArxiv(topic, 8)),
    job(`google_news:${topic}`, () => fetchGoogleNewsRss(topic)),
    job(`semantic_scholar:${topic}`, () => fetchSemanticScholar(topic, "year", 8)),
    job(`hackernews:${topic}`, () => fetchHackerNewsAlgolia(topic, 5))
  ]);

  const results = await Promise.allSettled(fetchJobs.map((item) => item.run()));
  const buckets = {
    arxiv: [],
    google_news: [],
    semantic_scholar: [],
    hackernews: []
  };

  results.forEach((result, index) => {
    const name = fetchJobs[index].name;
    const [source] = name.split(":");

    if (result.status === "fulfilled") {
      buckets[source].push(...result.value);
    } else {
      failures.push({ source: name, error: result.reason?.message ?? String(result.reason) });
    }
  });

  const news = rankNews([
    ...(prefs.news_sources?.includes("google_news") === false ? [] : buckets.google_news),
    ...(prefs.news_sources?.includes("hackernews") === false ? [] : buckets.hackernews)
  ]);

  const papersByTopic = {};
  for (const topic of topics) {
    const topicPapers = dedupePapers([
      ...buckets.arxiv.filter((paper) => paper.topic === topic),
      ...buckets.semantic_scholar.filter((paper) => paper.topic === topic)
    ]);
    const selected = scorePapers(topicPapers, topic).slice(0, maxPapersPerTopic);
    papersByTopic[topic] = await summarizePapers(selected, {
      dryRun: options.dryRun,
      apiKey: process.env.GROQ_API_KEY
    });
  }

  const allSelectedPapers = Object.values(papersByTopic).flat().sort((a, b) => b.score - a.score);
  const editorsPick = await selectEditorsPick(allSelectedPapers, {
    dryRun: options.dryRun,
    apiKey: process.env.GROQ_API_KEY
  });

  const markdown = composeMorningBrief({
    date: new Date(),
    news,
    papersByTopic,
    editorsPick,
    style: options.digestStyle ?? prefs.digest_style
  });

  if (options.json) {
    return {
      topics,
      failures,
      news,
      papersByTopic,
      editorsPick,
      markdown
    };
  }

  if (prefs.delivery?.terminal !== false || options.terminal) {
    printDigest(markdown);
  }

  if (prefs.delivery?.markdown || options.save) {
    const path = await saveMarkdown(markdown, { outputDir: __dirname });
    console.error(chalk.green(`Saved Markdown digest to ${path}`));
  }

  if (prefs.delivery?.webhook || options.webhook) {
    await postWebhook(markdown);
    console.error(chalk.green("Posted digest to webhook"));
  }

  if (failures.length) {
    console.error(chalk.yellow("\nCompleted with source failures:"));
    failures.forEach((failure) => console.error(chalk.yellow(`- ${failure.source}: ${failure.error}`)));
  }

  return {
    topics,
    failures,
    news,
    papersByTopic,
    editorsPick,
    markdown
  };
}

async function loadPrefs() {
  const prefsPath = resolve(__dirname, "user_prefs.json");
  return JSON.parse(await readFile(prefsPath, "utf8"));
}

function job(name, run) {
  return { name, run };
}

function parseArgs(argv) {
  const options = {
    dryRun: false,
    topics: []
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--dry-run") options.dryRun = true;
    if (arg === "--json") options.json = true;
    if (arg === "--save") options.save = true;
    if (arg === "--webhook") options.webhook = true;
    if (arg === "--topics") {
      options.topics = (argv[index + 1] ?? "")
        .split(",")
        .map((topic) => topic.trim())
        .filter(Boolean);
      index += 1;
    }
    if (arg === "--style") {
      options.digestStyle = argv[index + 1];
      index += 1;
    }
  }

  return options;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = parseArgs(process.argv.slice(2));
  runMorningBrief(options)
    .then((result) => {
      if (options.json) {
        console.log(JSON.stringify(result, null, 2));
      }
    })
    .catch((error) => {
      console.error(chalk.red(error.stack ?? error.message));
      process.exitCode = 1;
    });
}
