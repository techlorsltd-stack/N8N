import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Campaign,
  CampaignStep,
  Contact,
  MessageTemplate,
  Segment,
} from '../../database/entities';
import { ContactsModule } from '../contacts/contacts.module';
import { DeliveryModule } from '../delivery/delivery.module';
import { AudienceService } from './audience.service';
import { CampaignsController } from './campaigns.controller';
import { CampaignsService } from './campaigns.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Campaign, CampaignStep, MessageTemplate, Segment, Contact]),
    DeliveryModule,
    ContactsModule,
  ],
  controllers: [CampaignsController],
  providers: [CampaignsService, AudienceService],
  exports: [CampaignsService],
})
export class CampaignsModule {}
