export async function fetchText(url, options = {}) {
  const retries = options.retries ?? 2;
  const { retries: _retries, ...fetchOptions } = options;
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    let response;

    try {
      response = await fetch(url, {
        ...fetchOptions,
        headers: {
          "User-Agent": process.env.HTTP_USER_AGENT ?? "morning-brief/1.0",
          ...(fetchOptions.headers ?? {})
        }
      });
    } catch (error) {
      lastError = error;
      if (error.name === "AbortError" || attempt === retries) throw error;
      await delay(backoffMs(attempt));
      continue;
    }

    if (response.ok) return response.text();

    lastError = new Error(`${response.status} ${response.statusText}`);
    if (!isTransient(response.status) || attempt === retries) {
      throw lastError;
    }

    await delay(backoffMs(attempt, response.headers.get("retry-after")));
  }

  throw lastError;
}

export async function fetchJson(url, options = {}) {
  const text = await fetchText(url, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.headers ?? {})
    }
  });

  return JSON.parse(text);
}

export function withTimeout(ms = 20000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  return {
    signal: controller.signal,
    cancel: () => clearTimeout(timeout)
  };
}

function isTransient(status) {
  return status === 429 || status >= 500;
}

function backoffMs(attempt, retryAfter) {
  const retryAfterSeconds = Number(retryAfter);
  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return Math.min(retryAfterSeconds * 1000, 30000);
  }

  return 1000 * 2 ** attempt;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
