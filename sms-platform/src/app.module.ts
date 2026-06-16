import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import configuration from './config/configuration';
import { DatabaseModule } from './database/database.module';
import { AuditModule } from './modules/audit/audit.module';
import { ComplianceModule } from './modules/compliance/compliance.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { InboxModule } from './modules/inbox/inbox.module';
import { AutomationModule } from './modules/automation/automation.module';
import { CampaignsModule } from './modules/campaigns/campaigns.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    // Internal event bus — the spine of the event-driven architecture.
    EventEmitterModule.forRoot({ global: true, wildcard: false }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    // Redis-backed queue connection shared by all registerQueue() calls.
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('redis.host'),
          port: config.get<number>('redis.port'),
          password: config.get<string>('redis.password'),
        },
      }),
    }),
    // Shared
    AuditModule,
    ComplianceModule,
    ContactsModule,
    // Layers
    DeliveryModule, // delivery (Telnyx)
    InboxModule, // inbox (Unibox)
    AutomationModule, // intelligence + automation
    CampaignsModule, // campaigns
    AnalyticsModule, // reporting
  ],
  controllers: [HealthController],
})
export class AppModule {}
