import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Contact, Suppression } from '../../database/entities';
import { ComplianceService } from './compliance.service';
import { ComplianceController } from './compliance.controller';
import { ComplianceListener } from './compliance.listener';

@Module({
  imports: [TypeOrmModule.forFeature([Suppression, Contact])],
  providers: [ComplianceService, ComplianceListener],
  controllers: [ComplianceController],
  exports: [ComplianceService],
})
export class ComplianceModule {}
