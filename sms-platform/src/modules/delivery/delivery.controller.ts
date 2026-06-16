import { Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Message } from '../../database/entities';
import { OutboundService } from './outbound.service';
import { toE164 } from '../../common/phone.util';

class SendMessageDto {
  @IsString() to!: string;
  @IsString() body!: string;
  @IsOptional() @IsString() from?: string;
}

@ApiTags('messages')
@Controller('messages')
export class DeliveryController {
  constructor(
    private readonly outbound: OutboundService,
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
  ) {}

  /** Send a single ad-hoc SMS (compliance-gated + queued like any other). */
  @Post()
  send(@Body() dto: SendMessageDto) {
    const to = toE164(dto.to) ?? dto.to;
    return this.outbound.send({ to, body: dto.body, from: dto.from });
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    const message = await this.messages.findOne({ where: { id } });
    if (!message) throw new NotFoundException();
    return message;
  }
}
