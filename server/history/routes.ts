import express, { Router, type RequestHandler } from 'express';
import { HISTORY_LIMITS, type ConversationSummary } from '../../shared/history.js';
import type { VerifiedUser } from '../auth.js';
import { ConversationTooLargeError } from './azureTableStore.js';
import { conversationBody, conversationId, isExpired, type HistoryStore } from './store.js';

interface Options {
  store: HistoryStore;
  retentionDays: number;
  /** Guards every route; must put the user on res.locals.user. */
  userGuard: RequestHandler;
}

/** REST API for saved conversations. Every route acts only on the signed-in user's data. */
export function historyRouter({ store, retentionDays, userGuard }: Options): Router {
  const router = Router();
  router.use(userGuard);
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use(express.json({ limit: '2mb' }));

  const userId = (res: express.Response) => (res.locals.user as VerifiedUser).id;

  /** Deletes expired conversations and, beyond the cap, the oldest ones. Returns what is left. */
  async function prune(user: string): Promise<ConversationSummary[]> {
    const all = (await store.list(user)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const keep: ConversationSummary[] = [];
    for (const summary of all) {
      if (
        isExpired(summary.updatedAt, retentionDays) ||
        keep.length >= HISTORY_LIMITS.maxConversations
      ) {
        await store.delete(user, summary.id);
      } else {
        keep.push(summary);
      }
    }
    return keep;
  }

  router.get('/', async (_req, res) => {
    res.json(await prune(userId(res)));
  });

  router.get('/:id', async (req, res) => {
    const id = conversationId.safeParse(req.params.id);
    const conversation = id.success ? await store.get(userId(res), id.data) : null;
    if (!conversation || isExpired(conversation.updatedAt, retentionDays)) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json(conversation);
  });

  router.put('/:id', async (req, res) => {
    const id = conversationId.safeParse(req.params.id);
    const body = conversationBody.safeParse(req.body);
    if (!id.success || !body.success) {
      res.status(400).json({ error: 'Invalid conversation' });
      return;
    }
    try {
      // The server sets the time, so a client cannot dodge retention.
      await store.save(userId(res), {
        id: id.data,
        ...body.data,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      if (!(error instanceof ConversationTooLargeError)) throw error;
      res.status(413).json({ error: 'Conversation too large' });
      return;
    }
    await prune(userId(res));
    res.status(204).end();
  });

  router.delete('/:id', async (req, res) => {
    const id = conversationId.safeParse(req.params.id);
    if (id.success) await store.delete(userId(res), id.data);
    res.status(204).end();
  });

  return router;
}
