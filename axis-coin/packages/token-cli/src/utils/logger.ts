import chalk from "chalk";

export const logInfo = (message: string) => {
  process.stdout.write(`${chalk.cyan("ℹ")} ${message}\n`);
};

export const logSuccess = (message: string) => {
  process.stdout.write(`${chalk.green("✔")} ${message}\n`);
};

export const logWarn = (message: string) => {
  process.stdout.write(`${chalk.yellow("⚠")} ${message}\n`);
};

export const logError = (message: string) => {
  process.stderr.write(`${chalk.red("✖")} ${message}\n`);
};
