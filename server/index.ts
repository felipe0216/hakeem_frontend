import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { ConfigError, loadConfig } from './config.js';
import { AzureTableHistoryStore } from './history/azureTableStore.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const staticDir = path.resolve(here, '../client');

try {
  const config = loadConfig();
  const historyStore = config.historyTable
    ? await AzureTableHistoryStore.connect(config.historyTable.endpoint, config.historyTable.name)
    : undefined;
  const app = createApp(config, { staticDir, historyStore });
  const server = app.listen(config.port, () => {
    console.log(
      `Hakeem server listening on port ${config.port} (agent: ${config.public.agentTransport}, sign-in: ${config.public.auth.enabled ? 'on' : 'off'}, history: ${config.public.history.mode})`,
    );
  });
  // App Service sends SIGTERM before it restarts or scales in; finish open requests first.
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 10_000).unref();
    });
  }
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
