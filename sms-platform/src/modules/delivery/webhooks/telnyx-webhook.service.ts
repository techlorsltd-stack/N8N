import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  FailureClass,
  Message,
  MessageDirection,
  MessageStatus,
} from '../../../database/entities';
import { ContactsService } from '../../contacts/contacts.service';
import { AuditService } from '../../audit/audit.service';
import {
  InboundMessageEventPayload,
  SmsEvents,
} from '../../../common/events/sms-events';
import { TelnyxWebhookEvent } from '../telnyx/telnyx.types';

/**
 * Translates raw Telnyx webhook events into state transitions on our single
 * source of truth (the messages table) and re-emits them on the internal event
 * bus so inbox + automation can react. Inbound and outbound are handled here but
 * never call each other — they only emit events.
 */
@Injectable()
export class TelnyxWebhookService {
  private readonly logger = new Logger(TelnyxWebhookService.name);

  constructor(
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
    private readonly contacts: ContactsService,
    private readonly events: EventEmitter2,
    private readonly audit: AuditService,
  ) {}

  async handle(event: TelnyxWebhookEvent): Promise<void> {
    const { event_type: type, payload } = event.data;
    switch (type) {
      case 'message.sent':
        await this.handleDlrSent(payload);
        break;
      case 'message.finalized':
        await this.handleDlrFinalized(payload);
        break;
      case 'message.received':
        await this.handleInbound(payload);
        break;
      default:
        this.logger.debug(`Ignoring unhandled Telnyx event type: ${type}`);
    }
  }

  /** Carrier accepted the message. */
  private async handleDlrSent(payload: TelnyxWebhookEvent['data']['payload']): Promise<void> {
    const message = await this.messages.findOne({ where: { providerMessageId: payload.id } });
    if (!message) return;
    if (message.status === MessageStatus.Queued) {
      message.status = MessageStatus.Sent;
      message.sentAt = payload.sent_at ? new Date(payload.sent_at) : new Date();
      await this.messages.save(message);
    }
  }

  /** Terminal DLR: delivered or failed. */
  private async handleDlrFinalized(payload: TelnyxWebhookEvent['data']['payload']): Promise<void> {
    const message = await this.messages.findOne({ where: { providerMessageId: payload.id } });
    if (!message) {
      this.logger.warn(`DLR for unknown provider message ${payload.id}`);
      return;
    }
    const recipientStatus = payload.to?.[0]?.status ?? '';
    const failed = payload.errors?.length || ['delivery_failed', 'sending_failed', 'failed'].includes(recipientStatus);

    if (failed) {
      message.status = MessageStatus.Failed;
      message.failureClass = FailureClass.CarrierBlock;
      message.failureDetail = payload.errors?.[0]?.detail ?? payload.errors?.[0]?.title ?? recipientStatus;
      await this.messages.save(message);
      this.events.emit(SmsEvents.MessageFailed, this.toEvent(message));
    } else {
      message.status = MessageStatus.Delivered;
      message.deliveredAt = payload.completed_at ? new Date(payload.completed_at) : new Date();
      message.cost = payload.cost?.amount ?? message.cost;
      await this.messages.save(message);
      this.events.emit(SmsEvents.MessageDelivered, this.toEvent(message));
    }
    await this.audit.record({
      action: failed ? 'message.failed' : 'message.delivered',
      entityType: 'message',
      entityId: message.id,
      payload: { providerId: payload.id, status: recipientStatus },
    });
  }

  /** A contact replied. Persist inbound + emit for inbox/automation. */
  private async handleInbound(payload: TelnyxWebhookEvent['data']['payload']): Promise<void> {
    const from = payload.from.phone_number;
    const to = payload.to?.[0]?.phone_number ?? '';
    const body = payload.text ?? '';

    // Ensure a contact exists (dedup by phone) so the reply is attributable.
    const contact = await this.contacts.upsert({ phone: from });

    const message = await this.messages.save(
      this.messages.create({
        direction: MessageDirection.Inbound,
        status: MessageStatus.Received,
        contactId: contact.id,
        fromNumber: from,
        toNumber: to,
        body,
        providerMessageId: payload.id,
        sentAt: payload.received_at ? new Date(payload.received_at) : new Date(),
      }),
    );

    const keyword = body.trim().split(/\s+/)[0]?.toUpperCase() || null;
    const eventPayload: InboundMessageEventPayload = {
      messageId: message.id,
      contactId: contact.id,
      campaignId: null,
      conversationId: null,
      from,
      to,
      body,
      status: MessageStatus.Received,
      keyword,
      occurredAt: new Date().toISOString(),
    };
    this.events.emit(SmsEvents.MessageReceived, eventPayload);
    await this.audit.record({
      action: 'message.received',
      entityType: 'message',
      entityId: message.id,
      payload: { from, keyword },
    });
  }

  private toEvent(m: Message) {
    return {
      messageId: m.id,
      contactId: m.contactId,
      campaignId: m.campaignId,
      conversationId: m.conversationId,
      from: m.fromNumber,
      to: m.toNumber,
      body: m.body,
      status: m.status,
      occurredAt: new Date().toISOString(),
    };
  }
}
