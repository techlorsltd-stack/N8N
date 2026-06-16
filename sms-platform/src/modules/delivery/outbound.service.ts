import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { FailureClass, Message, MessageDirection, MessageStatus } from '../../database/entities';
import { ComplianceService } from '../compliance/compliance.service';
import { SmsEvents } from '../../common/events/sms-events';
import { OUTBOUND_QUEUE, OutboundJobData } from './delivery.constants';
import { SenderPoolService } from './sender-pool.service';

export interface SendParams {
  to: string;
  body: string;
  from?: string;
  contactId?: string | null;
  conversationId?: string | null;
  campaignId?: string | null;
  campaignStepId?: string | null;
  messagingProfileId?: string | null;
  abVariant?: string | null;
  /** Delay before the job becomes eligible to send (drip/sequence steps). */
  delayMs?: number;
}

/**
 * Public entry point for sending. Persists a `queued` Message (the source of
 * truth) and enqueues a BullMQ job. Compliance is enforced HERE: suppressed
 * numbers are recorded as failed and never enqueued.
 */
@Injectable()
export class OutboundService {
  private readonly logger = new Logger(OutboundService.name);

  constructor(
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
    @InjectQueue(OUTBOUND_QUEUE)
    private readonly queue: Queue<OutboundJobData>,
    private readonly senderPool: SenderPoolService,
    private readonly compliance: ComplianceService,
    private readonly events: EventEmitter2,
  ) {}

  async send(params: SendParams): Promise<Message> {
    const { from } = params.from
      ? { from: params.from }
      : await this.senderPool.pickFrom(params.messagingProfileId);

    const message = this.messages.create({
      direction: MessageDirection.Outbound,
      status: MessageStatus.Queued,
      contactId: params.contactId ?? null,
      conversationId: params.conversationId ?? null,
      campaignId: params.campaignId ?? null,
      campaignStepId: params.campaignStepId ?? null,
      fromNumber: from,
      toNumber: params.to,
      body: params.body,
      abVariant: params.abVariant ?? null,
    });

    // Hard compliance gate before anything leaves the building.
    if (await this.compliance.isSuppressed(params.to)) {
      message.status = MessageStatus.Failed;
      message.failureClass = FailureClass.OptedOut;
      message.failureDetail = 'Recipient is on the suppression list';
      const saved = await this.messages.save(message);
      this.logger.warn(`Blocked send to suppressed number ${params.to}`);
      return saved;
    }

    const saved = await this.messages.save(message);
    this.events.emit(SmsEvents.MessageQueued, this.toEvent(saved));

    await this.queue.add(
      'send',
      { messageId: saved.id },
      {
        delay: params.delayMs && params.delayMs > 0 ? params.delayMs : undefined,
        attempts: 1, // retries handled explicitly in the processor for classification
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    );
    return saved;
  }

  /** Bulk send helper — batches sends for a campaign audience. */
  async sendBulk(common: Omit<SendParams, 'to' | 'body'>, recipients: Array<{ to: string; body: string; contactId?: string }>): Promise<number> {
    let enqueued = 0;
    for (const r of recipients) {
      await this.send({ ...common, to: r.to, body: r.body, contactId: r.contactId ?? null });
      enqueued++;
    }
    return enqueued;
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
