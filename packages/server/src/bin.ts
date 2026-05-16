#!/usr/bin/env node
import { loadConfig } from "./config.js";
import { buildServer } from "./server.js";

const config = loadConfig();

buildServer(config)
  .then(({ app }) => app.listen({ host: config.host, port: config.port }))
  .then((address) => {
    process.stdout.write(`Skillpack registry listening on ${address}\n`);
  })
  .catch((err) => {
    process.stderr.write(`Failed to start: ${(err as Error).stack ?? err}\n`);
    process.exit(1);
  });
