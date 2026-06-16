import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Suppression } from '../../database/entities';
import { ComplianceService } from './compliance.service';
import { toE164 } from '../../common/phone.util';

class OptOutDto {
  @IsString() phone!: string;
  @IsOptional() @IsString() reason?: string;
}

@ApiTags('compliance')
@Controller('compliance')
export class ComplianceController {
  constructor(
    private readonly compliance: ComplianceService,
    @InjectRepository(Suppression)
    private readonly suppressions: Repository<Suppression>,
  ) {}

  /** The global suppression (STOP) list. */
  @Get('suppressions')
  list(@Query('limit') limit = '100') {
    return this.suppressions.find({
      order: { createdAt: 'DESC' },
      take: Math.min(parseInt(limit, 10) || 100, 1000),
    });
  }

  @Post('opt-out')
  async optOut(@Body() dto: OptOutDto) {
    const phone = toE164(dto.phone) ?? dto.phone;
    await this.compliance.optOut(phone, dto.reason ?? 'manual', 'api');
    return { phone, status: 'opted_out' };
  }

  @Post('opt-in')
  async optIn(@Body() dto: OptOutDto) {
    const phone = toE164(dto.phone) ?? dto.phone;
    await this.compliance.optIn(phone, 'api');
    return { phone, status: 'opted_in' };
  }
}
