import type { Credentials } from '../credentials.js';

declare global {
  namespace Express {
    interface Request {
      scopes: string[];
      credentials: Credentials;
    }
  }
}

export {};
