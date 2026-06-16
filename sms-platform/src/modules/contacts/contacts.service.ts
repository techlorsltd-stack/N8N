import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Contact, Tag } from '../../database/entities';
import { UpsertContactDto } from './dto/contact.dto';
import { countryFor, toE164 } from '../../common/phone.util';

export interface ImportResult {
  imported: number;
  updated: number;
  skippedInvalid: number;
  invalidSamples: string[];
}

/**
 * Contact CRUD + bulk import. Phone (E.164) is the dedup primary key: imports
 * upsert on phone, so re-importing a lead never creates a duplicate.
 */
@Injectable()
export class ContactsService {
  private readonly logger = new Logger(ContactsService.name);

  constructor(
    @InjectRepository(Contact)
    private readonly contacts: Repository<Contact>,
    @InjectRepository(Tag)
    private readonly tags: Repository<Tag>,
  ) {}

  findOne(id: string) {
    return this.contacts.findOne({ where: { id }, relations: { tags: true } });
  }

  findByPhone(phone: string) {
    return this.contacts.findOne({ where: { phone }, relations: { tags: true } });
  }

  list(limit = 100, offset = 0) {
    return this.contacts.find({
      order: { createdAt: 'DESC' },
      take: Math.min(limit, 1000),
      skip: offset,
      relations: { tags: true },
    });
  }

  async upsert(dto: UpsertContactDto): Promise<Contact> {
    const phone = toE164(dto.phone, dto.country);
    if (!phone) {
      throw new NotFoundException(`Invalid phone number: ${dto.phone}`);
    }
    let contact = await this.contacts.findOne({ where: { phone }, relations: { tags: true } });
    if (!contact) {
      contact = this.contacts.create({ phone });
    }
    contact.firstName = dto.firstName ?? contact.firstName ?? null;
    contact.lastName = dto.lastName ?? contact.lastName ?? null;
    contact.company = dto.company ?? contact.company ?? null;
    contact.country = dto.country ?? contact.country ?? countryFor(phone);
    contact.customFields = { ...(contact.customFields ?? {}), ...(dto.customFields ?? {}) };
    if (dto.tags?.length) {
      contact.tags = await this.resolveTags(dto.tags);
    }
    return this.contacts.save(contact);
  }

  /** Bulk import (CSV rows / API payloads), deduplicating by phone. */
  async import(rows: UpsertContactDto[]): Promise<ImportResult> {
    const result: ImportResult = { imported: 0, updated: 0, skippedInvalid: 0, invalidSamples: [] };

    // Normalise + drop invalids, then collapse duplicates within the batch.
    const normalised = new Map<string, UpsertContactDto>();
    for (const row of rows) {
      const phone = toE164(row.phone, row.country);
      if (!phone) {
        result.skippedInvalid++;
        if (result.invalidSamples.length < 10) result.invalidSamples.push(row.phone);
        continue;
      }
      normalised.set(phone, { ...row, phone });
    }

    const phones = [...normalised.keys()];
    const existing = new Set(
      (await this.contacts.find({ where: { phone: In(phones) }, select: ['phone'] })).map((c) => c.phone),
    );

    for (const dto of normalised.values()) {
      await this.upsert(dto);
      if (existing.has(dto.phone)) result.updated++;
      else result.imported++;
    }
    this.logger.log(
      `Import: ${result.imported} new, ${result.updated} updated, ${result.skippedInvalid} invalid`,
    );
    return result;
  }

  private async resolveTags(names: string[]): Promise<Tag[]> {
    const existing = await this.tags.find({ where: { name: In(names) } });
    const existingNames = new Set(existing.map((t) => t.name));
    const toCreate = names.filter((n) => !existingNames.has(n)).map((name) => this.tags.create({ name }));
    const created = toCreate.length ? await this.tags.save(toCreate) : [];
    return [...existing, ...created];
  }
}
