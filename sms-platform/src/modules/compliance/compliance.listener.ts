import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  InboundMessageEventPayload,
  SmsEvents,
} from '../../common/events/sms-events';
import { ComplianceService } from './compliance.service';

/**
 * Guaranteed, non-bypassable STOP/START handling. This runs for every inbound
 * message regardless of any user-configured automation rules, so opt-out is
 * always honoured (legal requirement) even if no rule exists.
 */
@Injectable()
export class ComplianceListener {
  private readonly logger = new Logger(ComplianceListener.name);

  constructor(private readonly compliance: ComplianceService) {}

  @OnEvent(SmsEvents.MessageReceived, { async: true })
  async onInbound(payload: InboundMessageEventPayload): Promise<void> {
    const kind = this.compliance.classifyKeyword(payload.body);
    if (kind === 'stop') {
      await this.compliance.optOut(payload.from, 'stop_keyword', payload.messageId);
    } else if (kind === 'start') {
      await this.compliance.optIn(payload.from, payload.messageId);
    }
  }
}
