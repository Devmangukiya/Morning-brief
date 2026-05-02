#!/usr/bin/env node
import "dotenv/config";
import cron from "node-cron";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import chalk from "chalk";
import { runMorningBrief } from "./index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const prefs = JSON.parse(await readFile(resolve(__dirname, "user_prefs.json"), "utf8"));
const schedule = prefs.cron ?? "0 7 * * *";

if (!cron.validate(schedule)) {
  throw new Error(`Invalid cron expression: ${schedule}`);
}

console.log(chalk.cyan(`Morning Brief scheduler active: ${schedule}`));

cron.schedule(schedule, async () => {
  console.log(chalk.dim(`[${new Date().toISOString()}] Running Morning Brief...`));
  try {
    await runMorningBrief();
  } catch (error) {
    console.error(chalk.red(error.stack ?? error.message));
  }
});
