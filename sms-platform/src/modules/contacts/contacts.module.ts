import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Contact, Tag } from '../../database/entities';
import { ContactsService } from './contacts.service';
import { ContactsController } from './contacts.controller';
import { PersonalizationService } from './personalization.service';

@Module({
  imports: [TypeOrmModule.forFeature([Contact, Tag])],
  providers: [ContactsService, PersonalizationService],
  controllers: [ContactsController],
  exports: [ContactsService, PersonalizationService],
})
export class ContactsModule {}
