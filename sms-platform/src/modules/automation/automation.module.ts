import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AutomationRule, Message } from '../../database/entities';
import { ComplianceModule } from '../compliance/compliance.module';
import { ContactsModule } from '../contacts/contacts.module';
import { DeliveryModule } from '../delivery/delivery.module';
import { InboxModule } from '../inbox/inbox.module';
import { AutomationController } from './automation.controller';
import { AutomationListener } from './automation.listener';
import { RulesEngineService } from './rules-engine.service';

/**
 * Intelligence + automation layer. Pure event consumer that runs IF/THEN rules
 * (auto-replies, routing, tagging, qualification) on top of message events.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([AutomationRule, Message]),
    DeliveryModule,
    InboxModule,
    ComplianceModule,
    ContactsModule,
  ],
  controllers: [AutomationController],
  providers: [RulesEngineService, AutomationListener],
  exports: [RulesEngineService],
})
export class AutomationModule {}
