import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';
import { ConversationStatus } from '../../database/entities';
import { InboxService } from './inbox.service';

class ReplyDto {
  @IsString() body!: string;
  @IsOptional() @IsString() agentId?: string;
}
class StatusDto {
  @IsString() status!: ConversationStatus;
}
class AssignDto {
  @IsOptional() @IsString() agentId?: string | null;
  @IsOptional() @IsString() teamId?: string | null;
}
class NoteDto {
  @IsString() body!: string;
  @IsOptional() @IsString() authorId?: string;
}
class LabelDto {
  @IsString() label!: string;
}

@ApiTags('inbox')
@Controller('inbox')
export class InboxController {
  constructor(private readonly inbox: InboxService) {}

  @Get('conversations')
  list(
    @Query('status') status?: ConversationStatus,
    @Query('agentId') agentId?: string,
    @Query('limit') limit = '50',
    @Query('offset') offset = '0',
  ) {
    return this.inbox.list(status, agentId, parseInt(limit, 10) || 50, parseInt(offset, 10) || 0);
  }

  @Get('conversations/:id')
  thread(@Param('id') id: string) {
    return this.inbox.thread(id);
  }

  @Post('conversations/:id/reply')
  reply(@Param('id') id: string, @Body() dto: ReplyDto) {
    return this.inbox.reply(id, dto.body, dto.agentId);
  }

  @Patch('conversations/:id/status')
  setStatus(@Param('id') id: string, @Body() dto: StatusDto) {
    return this.inbox.setStatus(id, dto.status);
  }

  @Patch('conversations/:id/assign')
  assign(@Param('id') id: string, @Body() dto: AssignDto) {
    return this.inbox.assign(id, dto.agentId ?? null, dto.teamId ?? null);
  }

  @Post('conversations/:id/labels')
  label(@Param('id') id: string, @Body() dto: LabelDto) {
    return this.inbox.addLabel(id, dto.label);
  }

  @Post('conversations/:id/notes')
  note(@Param('id') id: string, @Body() dto: NoteDto) {
    return this.inbox.addNote(id, dto.body, dto.authorId);
  }
}
