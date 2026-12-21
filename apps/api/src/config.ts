import { z } from 'zod';

/** Empty strings in the environment count as "not set". */
const optional = (value: unknown) => (value === '' ? undefined : value);

const portError = 'must be a whole number from 1 to 65535';

const schema = z.object({
  NODE_ENV: z.preprocess(
    optional,
    z
      .enum(['development', 'test', 'production'], {
        error: 'must be development, test or production',
      })
      .default('development'),
  ),
  PORT: z.preprocess(
    optional,
    z.coerce
      .number({ error: portError })
      .int({ error: portError })
      .min(1, { error: portError })
      .max(65_535, { error: portError })
      .default(3000),
  ),
  LOG_LEVEL: z.preprocess(
    optional,
    z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'], {
        error: 'must be fatal, error, warn, info, debug or trace',
      })
      .default('info'),
  ),
  DATABASE_URL: z.preprocess(
    optional,
    z.url({ protocol: /^postgres(ql)?$/, error: 'must be a postgres:// or postgresql:// URL' }),
  ),
  REDIS_URL: z.preprocess(
    optional,
    z.url({ protocol: /^rediss?$/, error: 'must be a redis:// or rediss:// URL' }),
  ),
  MESSENGER_VERIFY_TOKEN: z.preprocess(optional, z.string()),
  META_APP_SECRET: z.preprocess(optional, z.string()),
  MESSENGER_PAGE_TOKEN: z.preprocess(optional, z.string()),
});

export type Config = Readonly<{
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  logLevel: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';
  databaseUrl: string;
  redisUrl: string;
  messengerVerifyToken: string;
  metaAppSecret: string;
  messengerPageToken: string;
}>;

/** Thrown when the environment is invalid. Lists variable names, never their values. */
export class ConfigError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`Invalid configuration:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ConfigError';
    this.problems = problems;
  }
}

/** Validates the environment once, at start-up. Reports every problem together. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = schema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const name = issue.path.join('.');
      const raw = env[name];
      const missing = raw === undefined || raw === '';
      return missing ? `${name} is required` : `${name}: ${issue.message}`;
    });
    throw new ConfigError(problems);
  }
  const c = result.data;
  return Object.freeze({
    nodeEnv: c.NODE_ENV,
    port: c.PORT,
    logLevel: c.LOG_LEVEL,
    databaseUrl: c.DATABASE_URL,
    redisUrl: c.REDIS_URL,
    messengerVerifyToken: c.MESSENGER_VERIFY_TOKEN,
    metaAppSecret: c.META_APP_SECRET,
    messengerPageToken: c.MESSENGER_PAGE_TOKEN,
  });
}
