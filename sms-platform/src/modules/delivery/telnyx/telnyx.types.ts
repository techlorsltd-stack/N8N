/** Subset of the Telnyx Messaging API shapes this platform relies on. */

export interface TelnyxSendRequest {
  from: string;
  to: string;
  text: string;
  messaging_profile_id?: string;
  /** Per-message DLR/inbound webhook override (else profile-level webhook). */
  webhook_url?: string;
}

export interface TelnyxMessageResource {
  id: string;
  record_type: 'message';
  direction: 'outbound' | 'inbound';
  from: { phone_number: string };
  to: Array<{ phone_number: string; status: string }>;
  text: string;
  parts: number;
  cost?: { amount: string; currency: string } | null;
  errors?: Array<{ code: string; title: string; detail?: string }>;
}

export interface TelnyxSendResponse {
  data: TelnyxMessageResource;
}

/** Envelope of every Telnyx webhook (DLR + inbound). */
export interface TelnyxWebhookEvent {
  data: {
    record_type: 'event';
    event_type:
      | 'message.sent'
      | 'message.finalized'
      | 'message.received'
      | string;
    id: string;
    occurred_at: string;
    payload: TelnyxWebhookPayload;
  };
}

export interface TelnyxWebhookPayload {
  id: string;
  direction: 'outbound' | 'inbound';
  from: { phone_number: string; carrier?: string };
  to: Array<{ phone_number: string; status?: string; carrier?: string }>;
  text: string;
  parts?: number;
  cost?: { amount: string; currency: string } | null;
  errors?: Array<{ code: string; title: string; detail?: string }>;
  completed_at?: string | null;
  sent_at?: string | null;
  received_at?: string | null;
}
