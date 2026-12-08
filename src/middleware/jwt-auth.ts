import { type Request, type Response, type NextFunction } from 'express';
import { verifyToken } from '../token-codec.js';

export async function jwtAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (authHeader === undefined || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }
  try {
    const { scopes, credentials } = await verifyToken(authHeader.slice(7));
    req.scopes = scopes;
    req.credentials = credentials;
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }
  next();
}
