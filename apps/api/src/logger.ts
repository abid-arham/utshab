import { pino, type Logger } from 'pino';
import type { Config } from './config.js';

/** Request headers that may carry secrets; their values are never logged. */
const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-hub-signature"]',
  'req.headers["x-hub-signature-256"]',
];

/**
 * Builds the application logger. Pretty-prints in development; otherwise emits
 * one JSON line per record, which is what log collectors expect. A destination
 * may be supplied (tests capture the lines). Sensitive request headers are
 * always redacted.
 */
export function createLogger(
  config: Pick<Config, 'logLevel' | 'nodeEnv'>,
  destination?: pino.DestinationStream,
): Logger {
  const redact = { paths: REDACT_PATHS, censor: '[redacted]' };
  if (destination) {
    return pino({ level: config.logLevel, redact }, destination);
  }
  if (config.nodeEnv === 'development') {
    return pino({
      level: config.logLevel,
      redact,
      transport: {
        target: 'pino-pretty',
        options: { translateTime: 'SYS:standard', ignore: 'pid,hostname' },
      },
    });
  }
  return pino({ level: config.logLevel, redact });
}
