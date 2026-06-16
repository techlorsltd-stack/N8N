import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Message, SenderNumber } from '../../database/entities';
import { ComplianceModule } from '../compliance/compliance.module';
import { ContactsModule } from '../contacts/contacts.module';
import { OUTBOUND_QUEUE } from './delivery.constants';
import { DeliveryController } from './delivery.controller';
import { DeliveryProcessor } from './delivery.processor';
import { OutboundService } from './outbound.service';
import { SenderPoolService } from './sender-pool.service';
import { TelnyxClient } from './telnyx/telnyx.client';
import { TelnyxWebhookController } from './webhooks/telnyx-webhook.controller';
import { TelnyxWebhookService } from './webhooks/telnyx-webhook.service';

/**
 * Delivery layer: Telnyx adapter, outbound queue + worker, sender pool and
 * webhook ingestion. Exposes OutboundService for campaigns/automation to send.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Message, SenderNumber]),
    BullModule.registerQueue({ name: OUTBOUND_QUEUE }),
    ComplianceModule,
    ContactsModule,
  ],
  controllers: [DeliveryController, TelnyxWebhookController],
  providers: [
    TelnyxClient,
    SenderPoolService,
    OutboundService,
    DeliveryProcessor,
    TelnyxWebhookService,
  ],
  exports: [OutboundService],
})
export class DeliveryModule {}
