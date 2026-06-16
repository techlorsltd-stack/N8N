/** BullMQ queue used for all outbound sends (batching + concurrency control). */
export const OUTBOUND_QUEUE = 'sms-outbound';

export interface OutboundJobData {
  messageId: string;
}
