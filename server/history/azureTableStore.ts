import type { TableClient } from '@azure/data-tables';
import type { SavedConversation, SavedMessage } from '../../shared/history.js';
import type { HistoryStore } from './store.js';

/** A table property holds at most 32K characters, so the messages are split across several. */
const CHUNK_CHARACTERS = 30_000;
/** A table row holds at most 1 MB. Larger conversations are refused. */
const MAX_CHUNKS = 15;

export class ConversationTooLargeError extends Error {}

interface Row {
  partitionKey: string;
  rowKey: string;
  title: string;
  updatedAt: string;
  chunks: number;
  [chunk: `c${number}`]: string;
}

function isNotFound(error: unknown): boolean {
  return (error as { statusCode?: number } | null)?.statusCode === 404;
}

/**
 * Keeps history in Azure Table Storage. One row per conversation:
 * partition = user ID, row = conversation ID.
 */
export class AzureTableHistoryStore implements HistoryStore {
  private ready: Promise<void> | null = null;

  constructor(private readonly table: TableClient) {}

  /** Connects with the App Service's managed identity (or your own sign-in when run locally). */
  static async connect(endpoint: string, tableName: string): Promise<AzureTableHistoryStore> {
    const [{ TableClient }, { DefaultAzureCredential }] = await Promise.all([
      import('@azure/data-tables'),
      import('@azure/identity'),
    ]);
    return new AzureTableHistoryStore(
      new TableClient(endpoint, tableName, new DefaultAzureCredential()),
    );
  }

  private ensureTable(): Promise<void> {
    this.ready ??= this.table.createTable().catch((error: unknown) => {
      this.ready = null;
      throw error;
    });
    return this.ready;
  }

  async list(userId: string) {
    await this.ensureTable();
    const rows = this.table.listEntities<Row>({
      queryOptions: {
        filter: `PartitionKey eq '${userId.replace(/'/g, "''")}'`,
        select: ['rowKey', 'title', 'updatedAt'],
      },
    });
    const summaries = [];
    for await (const row of rows) {
      summaries.push({ id: row.rowKey, title: row.title, updatedAt: row.updatedAt });
    }
    return summaries;
  }

  async get(userId: string, id: string) {
    await this.ensureTable();
    let row: Row;
    try {
      row = await this.table.getEntity<Row>(userId, id);
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
    let json = '';
    for (let index = 0; index < row.chunks; index += 1) json += row[`c${index}`] ?? '';
    return {
      id,
      title: row.title,
      updatedAt: row.updatedAt,
      messages: JSON.parse(json) as SavedMessage[],
    };
  }

  async save(userId: string, conversation: SavedConversation) {
    await this.ensureTable();
    const json = JSON.stringify(conversation.messages);
    const chunks = Math.ceil(json.length / CHUNK_CHARACTERS);
    if (chunks > MAX_CHUNKS) {
      throw new ConversationTooLargeError('The conversation is too large to save.');
    }
    const row: Row = {
      partitionKey: userId,
      rowKey: conversation.id,
      title: conversation.title,
      updatedAt: conversation.updatedAt,
      chunks,
    };
    for (let index = 0; index < chunks; index += 1) {
      row[`c${index}`] = json.slice(index * CHUNK_CHARACTERS, (index + 1) * CHUNK_CHARACTERS);
    }
    // "Replace" drops chunks left over from a longer earlier version.
    await this.table.upsertEntity(row, 'Replace');
  }

  async delete(userId: string, id: string) {
    await this.ensureTable();
    try {
      await this.table.deleteEntity(userId, id);
    } catch (error) {
      if (!isNotFound(error)) throw error;
    }
  }
}
