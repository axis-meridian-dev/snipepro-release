#!/usr/bin/env node
import("./cli").then(({ runCli }) => runCli()).catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
