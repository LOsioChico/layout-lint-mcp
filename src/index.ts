#!/usr/bin/env node
import { startServer } from "./server.js";

startServer().catch((error) => {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  process.stderr.write(`layout-lint-mcp failed to start: ${message}\n`);
  process.exit(1);
});
