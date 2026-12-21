import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

/** A message to a player, with up to 13 buttons of up to 20 characters each. */
export interface OutboundMessage {
  text: string;
  buttons?: { title: string; payload: string }[];
}

export type SendMessage = (recipientId: string, message: OutboundMessage) => Promise<void>;

export interface ClientOptions {
  pageToken: string;
  /** Changed only by tests. */
  graphUrl?: string;
  retryDelayMs?: number;
}

/** Meta refused the message. `code` is Meta's own error number. */
export class SendError extends Error {
  override readonly name = 'SendError';
  constructor(
    message: string,
    readonly code: number | undefined,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

const ATTEMPTS = 3;
const TIMEOUT_MS = 10_000;
/** Unknown error, service down, and three kinds of rate limit. */
const TEMPORARY_CODES = new Set([1, 2, 4, 32, 613]);

const errorSchema = z.object({
  error: z.object({
    message: z.string(),
    code: z.number(),
    is_transient: z.boolean().optional(),
  }),
});

/** Sends replies through Meta's Send API, and tries again when the problem looks temporary. */
export function createMessengerClient(options: ClientOptions): SendMessage {
  const url = `${options.graphUrl ?? 'https://graph.facebook.com/v25.0'}/me/messages`;
  const retryDelayMs = options.retryDelayMs ?? 500;

  async function attempt(recipientId: string, { text, buttons }: OutboundMessage): Promise<void> {
    const response = await fetch(url, {
      method: 'POST',
      // In a header, not the URL, so the token can't end up in a log.
      headers: {
        authorization: `Bearer ${options.pageToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        recipient: { id: recipientId },
        messaging_type: 'RESPONSE',
        message: {
          text,
          ...(buttons && {
            quick_replies: buttons.map((button) => ({ content_type: 'text', ...button })),
          }),
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return;

    const problem = errorSchema.safeParse(await response.json().catch(() => null)).data?.error;
    throw new SendError(
      problem?.message ?? `Meta answered ${String(response.status)}`,
      problem?.code,
      response.status >= 500 ||
        response.status === 429 ||
        problem?.is_transient === true ||
        (problem !== undefined && TEMPORARY_CODES.has(problem.code)),
    );
  }

  return async (recipientId, message) => {
    for (let tried = 1; ; tried++) {
      try {
        await attempt(recipientId, message);
        return;
      } catch (error) {
        // Anything that isn't a SendError is a network failure or a timeout.
        const retryable = !(error instanceof SendError) || error.retryable;
        if (!retryable || tried === ATTEMPTS) throw error;
        await sleep(retryDelayMs * 2 ** (tried - 1));
      }
    }
  };
}
