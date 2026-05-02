export async function postWebhook(markdown, webhookUrl = process.env.WEBHOOK_URL) {
  if (!webhookUrl) {
    throw new Error("WEBHOOK_URL is not configured");
  }

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      text: markdown,
      content: markdown
    })
  });

  if (!response.ok) {
    throw new Error(`Webhook failed: ${response.status} ${response.statusText}`);
  }
}
