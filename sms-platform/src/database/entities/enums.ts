export enum ConsentStatus {
  Unknown = 'unknown',
  OptedIn = 'opted_in',
  OptedOut = 'opted_out',
}

export enum MessageDirection {
  Outbound = 'outbound',
  Inbound = 'inbound',
}

/** Single source of truth for delivery state: queued -> sent -> delivered | failed. */
export enum MessageStatus {
  Queued = 'queued',
  Sent = 'sent',
  Delivered = 'delivered',
  Failed = 'failed',
  Received = 'received', // inbound messages land here
}

/** Classification of a failed send, used for retry decisions and analytics. */
export enum FailureClass {
  None = 'none',
  InvalidNumber = 'invalid_number',
  CarrierBlock = 'carrier_block',
  RateLimit = 'rate_limit',
  OptedOut = 'opted_out',
  Unknown = 'unknown',
}

export enum CampaignType {
  Single = 'single',
  Drip = 'drip',
  Sequence = 'sequence',
}

export enum CampaignStatus {
  Draft = 'draft',
  Scheduled = 'scheduled',
  Running = 'running',
  Paused = 'paused',
  Completed = 'completed',
}

export enum ConversationStatus {
  Open = 'open',
  Pending = 'pending',
  Resolved = 'resolved',
}

export enum AutomationTrigger {
  MessageReceived = 'message.received',
  MessageDelivered = 'message.delivered',
  MessageFailed = 'message.failed',
  TimeDelay = 'time.delay',
}
