import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { AutomationRule, AutomationTrigger } from '../../database/entities';

class RuleDto {
  @IsString() name!: string;
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsInt() priority?: number;
  @IsEnum(AutomationTrigger) trigger!: AutomationTrigger;
  @IsOptional() @IsString() campaignId?: string | null;
  @IsOptional() @IsArray() conditions?: Array<Record<string, unknown>>;
  @IsOptional() @IsArray() actions?: Array<Record<string, unknown>>;
}

@ApiTags('automation')
@Controller('automation/rules')
export class AutomationController {
  constructor(
    @InjectRepository(AutomationRule)
    private readonly rules: Repository<AutomationRule>,
  ) {}

  @Get()
  list() {
    return this.rules.find({ order: { priority: 'ASC' } });
  }

  @Post()
  create(@Body() dto: RuleDto) {
    return this.rules.save(this.rules.create(dto as Partial<AutomationRule>));
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: RuleDto) {
    const existing = await this.rules.findOneByOrFail({ id });
    await this.rules.save(this.rules.merge(existing, dto as Partial<AutomationRule>));
    return this.rules.findOne({ where: { id } });
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.rules.delete(id);
    return { deleted: true };
  }
}
