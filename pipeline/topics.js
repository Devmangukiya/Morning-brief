const TOPIC_ALIASES = new Map([
  ["ai", ["artificial intelligence", "machine learning", "deep learning", "large language model", "generative ai"]],
  ["artificial intelligence", ["artificial intelligence", "machine learning", "deep learning", "large language model", "generative ai"]],
  ["llm", ["large language model", "llm", "language model", "transformer"]],
  ["llms", ["large language model", "llm", "language model", "transformer"]],
  ["nlp", ["natural language processing", "nlp", "language model"]],
  ["quantum computing", ["quantum computing", "quantum computer", "quantum algorithm", "quantum error correction"]],
  ["neuroscience", ["neuroscience", "neural", "brain", "cognitive neuroscience"]]
]);

export function expandTopic(topic) {
  const normalized = normalizeTopic(topic);
  const aliases = TOPIC_ALIASES.get(normalized) ?? [topic];
  return unique([topic, ...aliases].map((item) => item.trim()).filter(Boolean)).slice(0, 5);
}

export function primaryAcademicQuery(topic) {
  const expanded = expandTopic(topic);
  if (normalizeTopic(topic) === "ai") return "artificial intelligence";
  return expanded[0] ?? topic;
}

export function buildArxivQuery(topic) {
  const clauses = expandTopic(topic).flatMap((term) => [
    `ti:${quoteArxivTerm(term)}`,
    `abs:${quoteArxivTerm(term)}`
  ]);

  return clauses.join(" OR ");
}

export function buildRelevanceMatchers(topic) {
  return expandTopic(topic).map((term) => {
    const normalized = normalizeText(term);
    const tokens = normalized.split(" ").filter(Boolean);
    return {
      term,
      normalized,
      tokens,
      isPhrase: tokens.length > 1
    };
  });
}

export function normalizeText(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeTopic(value) {
  return normalizeText(value);
}

function quoteArxivTerm(term) {
  const clean = String(term).replace(/"/g, "").trim();
  return clean.includes(" ") ? `"${clean}"` : clean;
}

function unique(items) {
  return [...new Set(items.map((item) => item.toLowerCase()))];
}
