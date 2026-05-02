import chalk from "chalk";

export function printDigest(markdown) {
  const formatted = markdown
    .split("\n")
    .map((line) => {
      if (line.startsWith("# ")) return chalk.bold.yellow(line);
      if (line.startsWith("## ")) return chalk.bold.cyan(line);
      if (line.startsWith("### ")) return chalk.bold.green(line);
      if (/^\d+\./.test(line)) return chalk.white(line);
      if (line.startsWith("- ")) return chalk.gray(line);
      if (line.startsWith("────────────────")) return chalk.dim(line);
      return line;
    })
    .join("\n");

  console.log(formatted);
}
