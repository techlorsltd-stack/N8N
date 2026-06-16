import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Message } from '../../database/entities';
import {
  MessageEventPayload,
  SmsEvents,
} from '../../common/events/sms-events';
import { InboxService } from './inbox.service';

/**
 * Bridges the event bus to the inbox. The inbox is a pure consumer of message
 * events — this is the only coupling point and it is one-directional.
 */
@Injectable()
export class InboxListener {
  private readonly logger = new Logger(InboxListener.name);

  constructor(
    private readonly inbox: InboxService,
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
  ) {}

  @OnEvent(SmsEvents.MessageReceived, { async: true })
  async onInbound(payload: MessageEventPayload): Promise<void> {
    const message = await this.messages.findOne({ where: { id: payload.messageId } });
    if (!message?.contactId) return;
    // For inbound, the channel number is OUR number (the `to`).
    await this.inbox.threadMessage(message, payload.to);
  }

  @OnEvent(SmsEvents.MessageSent, { async: true })
  async onOutbound(payload: MessageEventPayload): Promise<void> {
    const message = await this.messages.findOne({ where: { id: payload.messageId } });
    if (!message?.contactId) return;
    // For outbound, the channel number is the `from`.
    await this.inbox.threadMessage(message, payload.from);
  }
}
