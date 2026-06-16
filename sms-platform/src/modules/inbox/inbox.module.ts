import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Conversation, ConversationNote, Message } from '../../database/entities';
import { DeliveryModule } from '../delivery/delivery.module';
import { InboxController } from './inbox.controller';
import { InboxListener } from './inbox.listener';
import { InboxService } from './inbox.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Conversation, ConversationNote, Message]),
    DeliveryModule,
  ],
  controllers: [InboxController],
  providers: [InboxService, InboxListener],
  exports: [InboxService],
})
export class InboxModule {}
