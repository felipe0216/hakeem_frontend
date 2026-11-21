import { SignJWT, exportJWK, generateKeyPair, createLocalJWKSet } from 'jose';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { createEntraVerifier, type TokenVerifier } from './auth.js';
import { loadConfig } from './config.js';

const TENANT = '11111111-1111-1111-1111-111111111111';
const CLIENT = '22222222-2222-2222-2222-222222222222';
const ISSUER = `https://login.microsoftonline.com/${TENANT}/v2.0`;

let verify: TokenVerifier;
let sign: (claims: Record<string, unknown>, options?: { expired?: boolean }) => Promise<string>;
let signWithOtherKey: (claims: Record<string, unknown>) => Promise<string>;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' };
  verify = createEntraVerifier(TENANT, CLIENT, createLocalJWKSet({ keys: [jwk] }));
  const build = (claims: Record<string, unknown>, expired = false) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuedAt()
      .setExpirationTime(expired ? '-1h' : '1h');
  sign = (claims, options) => build(claims, options?.expired).sign(privateKey);
  signWithOtherKey = (claims) => build(claims).sign(other.privateKey);
});

const good = { iss: ISSUER, aud: CLIENT, tid: TENANT, oid: 'user-oid-1', name: 'Test User' };

describe('createEntraVerifier', () => {
  it('accepts a valid token and returns the user', async () => {
    expect(await verify(await sign(good))).toEqual({ id: 'user-oid-1', name: 'Test User' });
  });

  it('rejects the wrong audience, issuer, tenant, signature, expiry and junk', async () => {
    await expect(verify(await sign({ ...good, aud: 'someone-else' }))).rejects.toThrow();
    await expect(
      verify(await sign({ ...good, iss: 'https://evil.example/v2.0' })),
    ).rejects.toThrow();
    await expect(verify(await sign({ ...good, tid: 'other-tenant' }))).rejects.toThrow();
    await expect(verify(await signWithOtherKey(good))).rejects.toThrow();
    await expect(verify(await sign(good, { expired: true }))).rejects.toThrow();
    await expect(verify('not-a-token')).rejects.toThrow();
  });

  it('rejects unsigned tokens', async () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = `${encode({ alg: 'none' })}.${encode({ ...good, exp: 9999999999 })}.`;
    await expect(verify(unsigned)).rejects.toThrow();
  });
});

describe('token endpoint with sign-in on', () => {
  const config = () =>
    loadConfig({
      AGENT_TRANSPORT: 'directline',
      DIRECTLINE_SECRET: 'top-secret',
      AUTH_ENABLED: 'true',
      ENTRA_TENANT_ID: TENANT,
      ENTRA_CANVAS_CLIENT_ID: CLIENT,
      ENTRA_TOKEN_EXCHANGE_SCOPE: 'api://x/scope',
    });
  const fetchImpl = (async () =>
    new Response(JSON.stringify({ token: 'tok', conversationId: 'c1' }), {
      status: 200,
    })) as unknown as typeof fetch;

  it('refuses requests without a valid token', async () => {
    const app = createApp(config(), { fetchImpl, verifyToken: verify });
    expect((await request(app).post('/api/directline/token')).status).toBe(401);
    const bad = await request(app)
      .post('/api/directline/token')
      .set('Authorization', 'Bearer nope');
    expect(bad.status).toBe(401);
  });

  it('binds the Direct Line token to the signed-in user', async () => {
    const app = createApp(config(), { fetchImpl, verifyToken: verify });
    const response = await request(app)
      .post('/api/directline/token')
      .set('Authorization', `Bearer ${await sign(good)}`);
    expect(response.status).toBe(200);
    expect(response.body.userId).toBe('dl_user-oid-1');
  });
});

describe('sign-in return page headers', () => {
  it('sets Cross-Origin-Opener-Policy everywhere except the sign-in return page', async () => {
    const app = createApp(loadConfig({}));
    expect((await request(app).get('/api/health')).headers['cross-origin-opener-policy']).toBe(
      'same-origin',
    );
    expect(
      (await request(app).get('/redirect.html')).headers['cross-origin-opener-policy'],
    ).toBeUndefined();
  });
});
