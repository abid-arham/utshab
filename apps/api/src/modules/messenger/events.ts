import { z } from 'zod';

/** One message or button tap from a player. */
export interface InboundEvent {
  /** Unique per event. Meta sends the same event again when it isn't sure we got it. */
  id: string;
  /** The player's Messenger ID. */
  senderId: string;
  /** When the player sent it, according to Meta, in milliseconds since 1970. */
  sentAt: number;
  /** Set when the player tapped a button. */
  payload?: string;
  /** Set when the player typed something. A tapped button also has its label here. */
  text?: string;
}

const eventSchema = z.object({
  sender: z.object({ id: z.string().min(1) }),
  timestamp: z.number(),
  message: z
    .object({
      mid: z.string().min(1),
      is_echo: z.boolean().optional(),
      text: z.string().optional(),
      quick_reply: z.object({ payload: z.string() }).optional(),
    })
    .optional(),
  postback: z
    .object({ mid: z.string().min(1).optional(), payload: z.string().optional() })
    .optional(),
});

const bodySchema = z.object({
  object: z.literal('page'),
  entry: z.array(z.object({ messaging: z.array(z.unknown()).default([]) })),
});

/**
 * Picks out what players sent. Read receipts, copies of our own messages and
 * anything we don't recognise are left out, so one odd event can't block the rest.
 */
export function parseEvents(body: unknown): InboundEvent[] {
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return [];
  return parsed.data.entry
    .flatMap((entry) => entry.messaging)
    .flatMap((raw): InboundEvent[] => {
      const event = eventSchema.safeParse(raw).data;
      if (!event || event.message?.is_echo) return [];
      const { message, postback } = event;
      if (!message && !postback) return [];
      const payload = message?.quick_reply?.payload ?? postback?.payload;
      return [
        {
          id: message?.mid ?? postback?.mid ?? `${event.sender.id}-${String(event.timestamp)}`,
          senderId: event.sender.id,
          sentAt: event.timestamp,
          ...(payload !== undefined && { payload }),
          ...(message?.text !== undefined && { text: message.text }),
        },
      ];
    });
}
