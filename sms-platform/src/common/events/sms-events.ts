/**
 * Canonical event names for the internal event bus (@nestjs/event-emitter).
 *
 * Design decision (per architecture): every SMS lifecycle change is an event.
 * The outbound delivery engine and the inbound inbox engine are decoupled and
 * communicate ONLY through these events — never by calling each other directly.
 * This keeps sending and inbox independently scalable and makes the automation
 * layer a pure event consumer.
 */
export const SmsEvents = {
  // Outbound lifecycle
  MessageQueued: 'message.queued',
  MessageSent: 'message.sent',
  MessageDelivered: 'message.delivered',
  MessageFailed: 'message.failed',
  // Inbound lifecycle
  MessageReceived: 'message.received',
  // Compliance
  ContactOptedOut: 'contact.opted_out',
  ContactOptedIn: 'contact.opted_in',
  // Inbox
  ConversationOpened: 'conversation.opened',
  ConversationUpdated: 'conversation.updated',
} as const;

export type SmsEventName = (typeof SmsEvents)[keyof typeof SmsEvents];

export interface MessageEventPayload {
  messageId: string;
  contactId: string | null;
  campaignId: string | null;
  conversationId: string | null;
  from: string;
  to: string;
  body: string;
  status: string;
  occurredAt: string;
}

export interface InboundMessageEventPayload extends MessageEventPayload {
  /** Normalised keyword extracted from the first token of the body, if any. */
  keyword: string | null;
}
