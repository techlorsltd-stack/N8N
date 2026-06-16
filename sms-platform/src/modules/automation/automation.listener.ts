import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AutomationTrigger, Message } from '../../database/entities';
import {
  InboundMessageEventPayload,
  MessageEventPayload,
  SmsEvents,
} from '../../common/events/sms-events';
import { countryFor } from '../../common/phone.util';
import { RulesEngineService } from './rules-engine.service';

/** Translates message events into RuleContext and runs the rules engine. */
@Injectable()
export class AutomationListener {
  constructor(
    private readonly engine: RulesEngineService,
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
  ) {}

  @OnEvent(SmsEvents.MessageReceived, { async: true })
  async onReceived(payload: InboundMessageEventPayload): Promise<void> {
    await this.engine.run({
      trigger: AutomationTrigger.MessageReceived,
      from: payload.from,
      body: payload.body,
      keyword: payload.keyword,
      campaignId: payload.campaignId,
      conversationId: await this.resolveConversationId(payload.messageId, payload.conversationId),
      contactId: payload.contactId,
      country: countryFor(payload.from),
    });
  }

  @OnEvent(SmsEvents.MessageDelivered, { async: true })
  async onDelivered(payload: MessageEventPayload): Promise<void> {
    await this.engine.run(this.fromOutbound(AutomationTrigger.MessageDelivered, payload));
  }

  @OnEvent(SmsEvents.MessageFailed, { async: true })
  async onFailed(payload: MessageEventPayload): Promise<void> {
    await this.engine.run(this.fromOutbound(AutomationTrigger.MessageFailed, payload));
  }

  private fromOutbound(trigger: AutomationTrigger, payload: MessageEventPayload) {
    return {
      trigger,
      from: payload.to, // the contact's number
      body: payload.body,
      keyword: null,
      campaignId: payload.campaignId,
      conversationId: payload.conversationId,
      contactId: payload.contactId,
      country: countryFor(payload.to),
    };
  }

  /**
   * The inbox listener threads conversations on the same event; re-read the
   * message to pick up its conversationId if it has already been linked.
   */
  private async resolveConversationId(messageId: string, current: string | null): Promise<string | null> {
    if (current) return current;
    const msg = await this.messages.findOne({ where: { id: messageId }, select: ['conversationId'] });
    return msg?.conversationId ?? null;
  }
}
