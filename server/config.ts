import { z } from 'zod';
import type { PublicConfig } from '../shared/config.js';

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalString = z.preprocess(emptyToUndefined, z.string().trim().optional());

const booleanFlag = z.preprocess(
  emptyToUndefined,
  z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
);

const schema = z
  .object({
    PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65535).default(3001)),
    AGENT_TRANSPORT: z.preprocess(emptyToUndefined, z.enum(['mock', 'directline']).default('mock')),
    DIRECTLINE_TOKEN_ENDPOINT: z.preprocess(emptyToUndefined, z.url().optional()),
    DIRECTLINE_SECRET: optionalString,
    DIRECTLINE_DOMAIN: z.preprocess(
      emptyToUndefined,
      z.url().default('https://directline.botframework.com/v3/directline'),
    ),
    AGENT_GREETING: booleanFlag,
    AUTH_ENABLED: booleanFlag,
    ENTRA_TENANT_ID: optionalString,
    ENTRA_CANVAS_CLIENT_ID: optionalString,
    ENTRA_TOKEN_EXCHANGE_SCOPE: optionalString,
    DEFAULT_LANGUAGE: z.preprocess(emptyToUndefined, z.enum(['en', 'ar']).default('en')),
    HISTORY_STORE: z.preprocess(
      emptyToUndefined,
      z.enum(['off', 'browser', 'azure-table']).default('browser'),
    ),
    HISTORY_RETENTION_DAYS: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(3650).default(90),
    ),
    HISTORY_TABLE_ENDPOINT: z.preprocess(emptyToUndefined, z.url().optional()),
    HISTORY_TABLE_NAME: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .regex(
          /^[A-Za-z][A-Za-z0-9]{2,62}$/,
          'Use 3 to 63 letters and digits, starting with a letter.',
        )
        .default('hakeemhistory'),
    ),
  })
  .superRefine((env, ctx) => {
    if (
      env.AGENT_TRANSPORT === 'directline' &&
      !env.DIRECTLINE_TOKEN_ENDPOINT &&
      !env.DIRECTLINE_SECRET
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['DIRECTLINE_TOKEN_ENDPOINT'],
        message: 'AGENT_TRANSPORT=directline needs DIRECTLINE_TOKEN_ENDPOINT or DIRECTLINE_SECRET.',
      });
    }
    if (env.HISTORY_STORE === 'azure-table') {
      if (!env.AUTH_ENABLED) {
        ctx.addIssue({
          code: 'custom',
          path: ['HISTORY_STORE'],
          message: 'HISTORY_STORE=azure-table needs AUTH_ENABLED=true so history is kept per user.',
        });
      }
      if (!env.HISTORY_TABLE_ENDPOINT) {
        ctx.addIssue({
          code: 'custom',
          path: ['HISTORY_TABLE_ENDPOINT'],
          message: 'HISTORY_STORE=azure-table needs HISTORY_TABLE_ENDPOINT.',
        });
      }
    }
    if (env.AUTH_ENABLED) {
      for (const key of [
        'ENTRA_TENANT_ID',
        'ENTRA_CANVAS_CLIENT_ID',
        'ENTRA_TOKEN_EXCHANGE_SCOPE',
      ] as const) {
        if (!env[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `AUTH_ENABLED=true needs ${key}.`,
          });
        }
      }
    }
  });

export interface ServerConfig {
  port: number;
  /** Secret. Stays on the server. */
  directLineSecret: string | null;
  /** Direct Line base URL used when the server issues tokens. */
  directLineDomain: string;
  /** Azure Table Storage location for history; null unless HISTORY_STORE=azure-table. */
  historyTable: { endpoint: string; name: string } | null;
  public: PublicConfig;
}

export class ConfigError extends Error {}

/** Reads and validates settings. Throws ConfigError listing every problem. */
export function loadConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'settings'}: ${issue.message}`)
      .join('\n');
    throw new ConfigError(`Invalid settings:\n${problems}`);
  }
  const value = parsed.data;
  return {
    port: value.PORT,
    directLineSecret: value.DIRECTLINE_SECRET ?? null,
    directLineDomain: value.DIRECTLINE_DOMAIN.replace(/\/+$/, ''),
    historyTable:
      value.HISTORY_STORE === 'azure-table' && value.HISTORY_TABLE_ENDPOINT
        ? { endpoint: value.HISTORY_TABLE_ENDPOINT, name: value.HISTORY_TABLE_NAME }
        : null,
    public: {
      agentTransport: value.AGENT_TRANSPORT,
      directLineTokenEndpoint: value.DIRECTLINE_TOKEN_ENDPOINT ?? null,
      directLineTokenViaServer: Boolean(value.DIRECTLINE_SECRET),
      agentGreeting: value.AGENT_GREETING,
      auth: {
        enabled: value.AUTH_ENABLED,
        tenantId: value.ENTRA_TENANT_ID ?? null,
        canvasClientId: value.ENTRA_CANVAS_CLIENT_ID ?? null,
        tokenExchangeScope: value.ENTRA_TOKEN_EXCHANGE_SCOPE ?? null,
      },
      defaultLanguage: value.DEFAULT_LANGUAGE,
      history: {
        mode: value.HISTORY_STORE === 'azure-table' ? 'server' : value.HISTORY_STORE,
        retentionDays: value.HISTORY_RETENTION_DAYS,
      },
    },
  };
}
