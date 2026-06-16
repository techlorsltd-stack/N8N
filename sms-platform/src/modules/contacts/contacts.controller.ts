import { Body, Controller, Get, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ContactsService } from './contacts.service';
import { ImportContactsDto, UpsertContactDto } from './dto/contact.dto';

@ApiTags('contacts')
@Controller('contacts')
export class ContactsController {
  constructor(private readonly contacts: ContactsService) {}

  @Get()
  list(@Query('limit') limit = '100', @Query('offset') offset = '0') {
    return this.contacts.list(parseInt(limit, 10) || 100, parseInt(offset, 10) || 0);
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    const contact = await this.contacts.findOne(id);
    if (!contact) throw new NotFoundException();
    return contact;
  }

  @Post()
  upsert(@Body() dto: UpsertContactDto) {
    return this.contacts.upsert(dto);
  }

  /** Bulk import; deduplicates by phone. CSV is parsed client-side into rows. */
  @Post('import')
  import(@Body() dto: ImportContactsDto) {
    return this.contacts.import(dto.contacts);
  }
}
