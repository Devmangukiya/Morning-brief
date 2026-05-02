import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export async function saveMarkdown(markdown, { outputDir = process.cwd(), date = new Date() } = {}) {
  const fileName = `morning_brief_${date.toISOString().slice(0, 10)}.md`;
  const filePath = join(outputDir, fileName);
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, markdown, "utf8");
  return filePath;
}
