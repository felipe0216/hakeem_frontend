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
  app.listen(config.port, () => {
    console.log(
      `Hakeem server listening on port ${config.port} (agent: ${config.public.agentTransport}, sign-in: ${config.public.auth.enabled ? 'on' : 'off'}, history: ${config.public.history.mode})`,
    );
  });
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
