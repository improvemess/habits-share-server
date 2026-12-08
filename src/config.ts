import 'dotenv/config';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === '')
    throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const config = {
  port: parseInt(process.env['PORT'] ?? '3000', 10),
  jwtSecret: requireEnv('JWT_SECRET'),
  tokenMasterSecret: requireEnv('TOKEN_MASTER_SECRET'),
};
