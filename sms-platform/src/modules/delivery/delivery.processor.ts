import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Job, Queue } from 'bullmq';
import { Repository } from 'typeorm';
import { FailureClass, Message, MessageStatus } from '../../database/entities';
import { AuditService } from '../audit/audit.service';
import { SmsEvents } from '../../common/events/sms-events';
import { OUTBOUND_QUEUE, OutboundJobData } from './delivery.constants';
import { TelnyxApiError, TelnyxClient } from './telnyx/telnyx.client';

/**
 * Worker that actually dispatches a queued Message to Telnyx.
 *
 * Concurrency (SMS_SEND_CONCURRENCY) is set on the processor; per-number rate
 * limiting is enforced via the queue's limiter. Failures are classified so that
 * transient errors (rate limit / 5xx) are retried with exponential backoff and
 * permanent errors (invalid number / carrier block) fail fast.
 */
@Processor(OUTBOUND_QUEUE, {
  concurrency: parseInt(process.env.SMS_SEND_CONCURRENCY ?? '10', 10),
  limiter: {
    max: Math.max(1, Math.round(parseFloat(process.env.SMS_RATE_LIMIT_PER_SECOND ?? '1'))),
    duration: 1000,
  },
})
export class DeliveryProcessor extends WorkerHost {
  private readonly logger = new Logger(DeliveryProcessor.name);
  private readonly maxRetries: number;

  constructor(
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
    @InjectQueue(OUTBOUND_QUEUE)
    private readonly queue: Queue<OutboundJobData>,
    private readonly telnyx: TelnyxClient,
    private readonly events: EventEmitter2,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    super();
    this.maxRetries = config.get<number>('delivery.maxRetries') ?? 3;
  }

  async process(job: Job<OutboundJobData>): Promise<void> {
    const message = await this.messages.findOne({ where: { id: job.data.messageId } });
    if (!message) {
      this.logger.warn(`Message ${job.data.messageId} not found; dropping job`);
      return;
    }
    if (message.status !== MessageStatus.Queued) {
      return; // already processed (idempotency)
    }

    try {
      const res = await this.telnyx.sendMessage({
        from: message.fromNumber,
        to: message.toNumber,
        text: message.body,
        messaging_profile_id:
          message.campaignId && this.profileForMessage(message) ? this.profileForMessage(message) : undefined,
      });

      message.providerMessageId = res.data.id;
      message.status = MessageStatus.Sent;
      message.sentAt = new Date();
      message.segmentCount = res.data.parts ?? 1;
      message.cost = res.data.cost?.amount ?? null;
      await this.messages.save(message);

      this.events.emit(SmsEvents.MessageSent, this.toEvent(message));
      await this.audit.record({
        action: 'message.sent',
        entityType: 'message',
        entityId: message.id,
        payload: { to: message.toNumber, providerId: res.data.id },
      });
    } catch (err) {
      await this.handleFailure(message, err);
    }
  }

  private async handleFailure(message: Message, err: unknown): Promise<void> {
    const telnyxErr = err instanceof TelnyxApiError ? err : null;
    const retryable = telnyxErr?.retryable ?? true;

    if (retryable && message.retryCount < this.maxRetries) {
      message.retryCount += 1;
      await this.messages.save(message);
      // Exponential backoff: 2s, 4s, 8s ...
      const delay = 2000 * 2 ** (message.retryCount - 1);
      await this.queue.add('send', { messageId: message.id }, { delay });
      this.logger.warn(
        `Send to ${message.toNumber} failed (retry ${message.retryCount}/${this.maxRetries} in ${delay}ms): ${(err as Error).message}`,
      );
      return;
    }

    message.status = MessageStatus.Failed;
    message.failureClass = this.classify(telnyxErr);
    message.failureDetail = (err as Error).message;
    await this.messages.save(message);

    this.events.emit(SmsEvents.MessageFailed, this.toEvent(message));
    await this.audit.record({
      action: 'message.failed',
      entityType: 'message',
      entityId: message.id,
      payload: { to: message.toNumber, failureClass: message.failureClass, detail: message.failureDetail },
    });
    this.logger.error(`Send to ${message.toNumber} permanently failed: ${message.failureDetail}`);
  }

  /** Map Telnyx error codes/status to our failure taxonomy. */
  private classify(err: TelnyxApiError | null): FailureClass {
    if (!err) return FailureClass.Unknown;
    if (err.statusCode === 429) return FailureClass.RateLimit;
    // Telnyx 400xx codes for invalid destination / unreachable numbers.
    const code = err.errorCode ?? '';
    if (['40002', '40005', '40300'].includes(code)) return FailureClass.InvalidNumber;
    if (['40010', '40012'].includes(code)) return FailureClass.CarrierBlock;
    if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) return FailureClass.CarrierBlock;
    return FailureClass.Unknown;
  }

  private profileForMessage(_message: Message): string | undefined {
    // Profile is resolved at enqueue time via SenderPool; placeholder hook for
    // per-message overrides if a campaign later needs them.
    return undefined;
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
