# morning-brief

`morning-brief` is a Node.js web app and CLI that fetches fresh research papers and tech/science news, ranks them, summarizes selected papers with Groq, and produces a structured Morning Brief digest.

## Features

- Parallel source fetching with `Promise.allSettled`
- Arxiv, Google News RSS, Semantic Scholar, and Hacker News Algolia fetchers
- DOI / arxiv ID / URL / title deduplication
- Recency, citation, and relevance scoring
- Groq summaries with a 3-concurrent-call limiter
- Color terminal output with `chalk`
- Optional Markdown saving and webhook delivery
- Web dashboard for running, reading, and copying briefs
- Daily scheduling with `node-cron`
- CLI-only `--dry-run` mode that skips LLM summarization
- `--topics` override for one-off runs

## Setup

```bash
cd morning-brief
npm install
cp .env.example .env
```

Edit `.env`:

```bash
GROQ_API_KEY=your_groq_key
WEBHOOK_URL=https://your-webhook-url
HTTP_USER_AGENT=morning-brief/1.0
```

Edit `user_prefs.json` to change topics, digest style, delivery options, or schedule.

## Web UI

Start the web app:

```bash
npm start
```

Open:

```text
http://localhost:3000
```

The server uses `PORT` when it is provided, which is what Railway sets in production.

The Web UI always runs the normal summarization path. If `GROQ_API_KEY` is not configured, it falls back to abstract snippets instead of failing the brief.

## CLI Usage

Run the CLI brief:

```bash
npm run brief
```

Run without Groq calls:

```bash
npm run dry-run
```

Override topics:

```bash
node index.js --topics "AI,neuroscience,quantum computing"
```

Save Markdown output:

```bash
node index.js --save
```

Return structured JSON:

```bash
node index.js --json --dry-run
```

Start the daily scheduler:

```bash
npm run schedule
```

The default cron expression is `0 7 * * *`, which runs once daily at 7:00 AM local machine time.

## Railway Deployment

1. Push this project to GitHub.
2. Create a new Railway project from the GitHub repo.
3. Set the Railway root directory to `morning-brief` if the repo contains files outside this folder.
4. Add environment variables:

```bash
GROQ_API_KEY=your_groq_key
WEBHOOK_URL=https://your-webhook-url
HTTP_USER_AGENT=morning-brief/1.0
```

5. Railway will run `npm install` and `npm start`. The included `Procfile` also points the web process to `npm start`.

## Configuration

`user_prefs.json`:

```json
{
  "topics": ["AI", "neuroscience", "quantum computing"],
  "max_papers_per_topic": 5,
  "news_sources": ["google_news", "hackernews"],
  "delivery_time": "07:00 local",
  "cron": "0 7 * * *",
  "digest_style": "executive",
  "delivery": {
    "terminal": true,
    "markdown": false,
    "webhook": false
  }
}
```

`digest_style` accepts:

- `executive`
- `deep-dive`
- `bullet-only`

## Project Structure

```text
morning-brief/
|-- server.js
|-- index.js
|-- public/
|   |-- index.html
|   |-- styles.css
|   `-- app.js
|-- agents/
|   |-- arxiv.js
|   |-- news.js
|   |-- scholar.js
|   |-- hackernews.js
|   `-- summarizer.js
|-- pipeline/
|   |-- dedupe.js
|   |-- scorer.js
|   `-- composer.js
|-- delivery/
|   |-- terminal.js
|   |-- markdown.js
|   `-- webhook.js
|-- scheduler.js
|-- user_prefs.json
`-- .env
```

## Notes

API and RSS failures are logged and the run continues with any successful sources. If `GROQ_API_KEY` is missing, the tool falls back to short abstract snippets so the digest still completes.
