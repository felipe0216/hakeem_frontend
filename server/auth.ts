import type { RequestHandler } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

export interface VerifiedUser {
  /** The user's object ID in the company directory. */
  id: string;
  name?: string;
}

export type TokenVerifier = (token: string) => Promise<VerifiedUser>;

/**
 * Checks an Entra ID token issued to this app: signature, issuer (this tenant),
 * audience (this app) and expiry.
 */
export function createEntraVerifier(
  tenantId: string,
  clientId: string,
  keys: JWTVerifyGetKey = createRemoteJWKSet(
    new URL(`https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`),
  ),
): TokenVerifier {
  return async (token) => {
    const { payload } = await jwtVerify(token, keys, {
      issuer: `https://login.microsoftonline.com/${tenantId}/v2.0`,
      audience: clientId,
      algorithms: ['RS256'],
    });
    if (payload.tid !== tenantId) throw new Error('Token is from another tenant.');
    const id = typeof payload.oid === 'string' ? payload.oid : payload.sub;
    if (!id) throw new Error('Token has no user ID.');
    return { id, name: typeof payload.name === 'string' ? payload.name : undefined };
  };
}

/** Requires a valid "Authorization: Bearer <token>" header; puts the user on res.locals.user. */
export function requireUser(verify: TokenVerifier): RequestHandler {
  return async (req, res, next) => {
    const header = req.get('Authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Sign-in required' });
      return;
    }
    try {
      res.locals.user = await verify(token);
      next();
    } catch (error) {
      console.warn(`Rejected a token: ${error instanceof Error ? error.message : 'unknown'}`);
      res.status(401).json({ error: 'Sign-in required' });
    }
  };
}
